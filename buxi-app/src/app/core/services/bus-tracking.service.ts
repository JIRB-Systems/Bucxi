import { Injectable, OnDestroy } from '@angular/core';
import { supabaseClient } from '../supabase-client';
import { SupabaseClient, RealtimeChannel } from '@supabase/supabase-js';
import { BehaviorSubject, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BusLocation, Ruta, Parada, Bus, TarifaAresep } from '../models/transport.model';
import { logError } from '../utils/log';
import { Horario, HorarioSalida } from '../models/features.model';

export type TipoReporte = 'ya_paso' | 'lleno' | 'no_paso' | 'atrasado';

export interface ReporteReciente {
  tipo: TipoReporte;
  parada_id: string | null;
  parada_nombre: string | null;
  cantidad: number;
  ultimo: string;
}

export interface EmpresaListItem {
  id: string;
  nombre: string;
  logo_url: string | null;
  rutaResumen: string;
  rutaCount: number;
  frecuencia: number | null;
  ratingAvg: number;
  ratingCount: number;
  badge: 'Popular' | 'Recomendada' | null;
}

@Injectable({ providedIn: 'root' })
export class BusTrackingService implements OnDestroy {
  private supabase: SupabaseClient;
  private channel: RealtimeChannel | null = null;

  private _busLocations = new BehaviorSubject<Map<string, BusLocation>>(new Map());
  busLocations$ = this._busLocations.asObservable();

  constructor() {
    this.supabase = supabaseClient();
  }

  async getRutas(): Promise<Ruta[]> {
    const { data, error } = await this.supabase
      .from('rutas')
      // !inner + filtro: una empresa desactivada se lleva sus rutas del mapa,
      // de la lista y del planificador. Antes solo desaparecía de "Empresas".
      .select('*, empresa:empresas!inner(nombre, logo_url)')
      .eq('estado', 'activa')
      .eq('empresa.estado', 'activo');
    if (error) throw error;
    return data as Ruta[];
  }

  // ---- REPORTES DE PASAJEROS ----
  // Lo de los últimos 30 minutos, resumido (sin quién reportó).
  async getReportesRecientes(rutaId: string): Promise<ReporteReciente[]> {
    const { data, error } = await this.supabase.rpc('reportes_recientes', { p_ruta_id: rutaId });
    if (error) throw error;
    return (data || []) as ReporteReciente[];
  }

  // Anota, anónimo, que este teléfono va arriba de ese bus (20261111120000):
  // la empresa ve los totales en Informes. La base comprueba que el bus esté
  // transmitiendo y que el pasajero esté al lado; si no, devuelve false.
  async registrarABordo(busId: string, sesion: string, lat: number, lng: number): Promise<boolean> {
    const { data, error } = await this.supabase.rpc('registrar_a_bordo', {
      p_bus_id: busId, p_sesion: sesion, p_lat: lat, p_lng: lng,
    });
    if (error) throw error;
    return data === true;
  }

  // Sin `.select()`: la tabla no se lee (lleva el usuario). El límite de
  // frecuencia lo pone la base y vuelve como error con el texto para mostrar.
  async reportar(rutaId: string, paradaId: string | null, tipo: TipoReporte): Promise<void> {
    const { error } = await this.supabase.from('reportes_pasajero').insert({ ruta_id: rutaId, parada_id: paradaId, tipo });
    if (error) throw error;
  }

  // Todos los tramos del mismo ramal que el tramo enlazado a la ruta, del más
  // caro (el viaje completo) al más barato: es la tabla "Tarifas" de la hoja.
  async getTarifasDelRamal(codigoFraccionamiento: string): Promise<TarifaAresep[]> {
    const { data: base, error } = await this.supabase
      .from('tarifas_aresep').select('codigo_ramal, codigo_ruta')
      .eq('codigo_fraccionamiento', codigoFraccionamiento).maybeSingle();
    if (error) throw error;
    if (!base) return [];
    let q = this.supabase.from('tarifas_aresep').select('*').eq('vigente', true);
    q = base.codigo_ramal ? q.eq('codigo_ramal', base.codigo_ramal) : q.eq('codigo_ruta', base.codigo_ruta);
    const { data, error: err2 } = await q.order('tarifa_regular', { ascending: false });
    if (err2) throw err2;
    return (data || []) as TarifaAresep[];
  }

  async getParadas(rutaId: string): Promise<Parada[]> {
    const { data, error } = await this.supabase
      .from('paradas')
      .select('*')
      .eq('ruta_id', rutaId)
      .order('orden');
    if (error) throw error;
    return data as Parada[];
  }

  // Sin cuenta la base niega la tabla de buses (solo se ven los de las
  // empresas que uno sigue) y la consulta salía como un 401 en la consola en
  // cada carga del mapa. Sin sesión ni se pregunta: los datos de cada bus
  // llegan igual con su posición (buses_en_vivo). getSession lee la sesión
  // guardada en el teléfono, no va a la red.
  async getActiveBuses(): Promise<Bus[]> {
    const { data: { session } } = await this.supabase.auth.getSession();
    if (!session) return [];
    const { data, error } = await this.supabase
      .from('buses')
      .select('*, ruta:rutas(nombre, origen, destino, color)')
      .in('estado', ['activo', 'en_ruta']);
    if (error) throw error;
    return data as Bus[];
  }

  // El color que cada empresa eligió para sus buses (Personalización, en el
  // panel de empresa). Devuelve solo las que eligieron alguno.
  //
  // Va en una consulta APARTE y no embebida en el select de los buses, y eso
  // es deliberado: `color_bus` es una columna nueva (20260919000000) y si el
  // código llega a producción antes que la migración, PostgREST responde 400
  // a todo el select que la mencione. Embebida, ese 400 dejaría el mapa sin
  // un solo bus; aparte, lo único que pasa es que todavía nadie tiene color
  // propio y los buses siguen con el color de su ruta, como siempre.
  async getColoresBusEmpresas(): Promise<Map<string, string>> {
    const { data, error } = await this.supabase.from('empresas').select('id, color_bus');
    if (error) {
      logError('cargar los colores de bus de las empresas', error);
      return new Map();
    }
    return new Map(
      (data || [])
        .filter((e: any) => e.color_bus)
        .map((e: any) => [e.id as string, e.color_bus as string]),
    );
  }

  async getRuta(rutaId: string): Promise<Ruta | null> {
    const { data, error } = await this.supabase
      .from('rutas')
      .select('*, empresa:empresas(nombre)')
      .eq('id', rutaId)
      .maybeSingle();
    if (error) throw error;
    return data as Ruta | null;
  }

  async getBusesByRuta(rutaId: string): Promise<Bus[]> {
    const { data, error } = await this.supabase
      .from('buses')
      .select('*, ruta:rutas(nombre, origen, destino, color)')
      .eq('ruta_id', rutaId)
      .in('estado', ['activo', 'en_ruta']);
    if (error) throw error;
    return data as Bus[];
  }

  // El "último punto por bus" lo resuelve Postgres (DISTINCT ON). Antes se
  // traía el historial completo y se deduplicaba acá, lo que crecía sin techo
  // a razón de ~17.000 filas por bus por día.
  //
  // Las posiciones del mapa del pasajero salen de buses_en_vivo
  // (20261021172627): el último punto de cada bus que está transmitiendo, para
  // cualquiera, con o sin cuenta y siga o no a la empresa. Devuelve filas
  // planas; acá se arman con la misma forma que tenía el join de antes
  // (`bus.ruta`, `bus.empresa`) para que el resto del mapa no cambie.
  async getBusesEnVivo(rutaId: string | null = null): Promise<BusLocation[]> {
    const { data, error } = await this.supabase.rpc('buses_en_vivo', { p_ruta_id: rutaId });
    if (error) throw error;
    return ((data || []) as any[]).map(f => ({
      id: f.id,
      bus_id: f.bus_id,
      latitud: f.latitud,
      longitud: f.longitud,
      velocidad: f.velocidad,
      heading: f.heading,
      timestamp: f.timestamp,
      anomalo: f.anomalo,
      retraso_min: f.retraso_min ?? null,
      ocupacion: f.ocupacion ?? null,
      bus: {
        id: f.bus_id,
        empresa_id: f.empresa_id,
        ruta_id: f.ruta_id,
        placa: f.placa,
        numero_unidad: f.numero_unidad,
        // Color propio y modelo (bus o flota): desde 20261109120000. Antes de
        // esa migración llegan undefined y el mapa sigue con el de la flota.
        color_bus: f.bus_color ?? null,
        modelo_bus: f.modelo ?? null,
        // Desde 20261225182632. Antes llega undefined: la ficha no dice nada.
        aire_acondicionado: f.aire_acondicionado ?? null,
        ruta: f.ruta_id ? { nombre: f.ruta_nombre, color: f.ruta_color } : undefined,
        empresa: { nombre: f.empresa_nombre, color_bus: f.empresa_color },
      } as any,
    }));
  }

  async getLocationsByRuta(rutaId: string): Promise<BusLocation[]> {
    return this.getBusesEnVivo(rutaId);
  }

  async getHorarios(rutaId: string): Promise<Horario[]> {
    const { data, error } = await this.supabase
      .from('horarios')
      .select('*')
      .eq('ruta_id', rutaId);
    if (error) throw error;
    return data as Horario[];
  }

  async getHorarioSalidas(rutaId: string): Promise<HorarioSalida[]> {
    const { data, error } = await this.supabase
      .from('horario_salidas')
      .select('*')
      .eq('ruta_id', rutaId)
      .order('hora');
    if (error) throw error;
    return data as HorarioSalida[];
  }

  // Todas las salidas de todas las rutas: es una tabla chica (unas pocas por
  // ruta y día) y "Cerca tuyo" la necesita para decir cuándo sale el próximo
  // cuando no hay ningún bus en camino.
  async getTodasLasSalidas(): Promise<HorarioSalida[]> {
    const { data, error } = await this.supabase
      .from('horario_salidas')
      .select('id, ruta_id, dia, hora')
      .order('hora');
    if (error) throw error;
    return data as HorarioSalida[];
  }

  async getAllParadas(): Promise<Parada[]> {
    const { data, error } = await this.supabase
      .from('paradas')
      .select('*')
      .order('ruta_id')
      .order('orden');
    if (error) throw error;
    return data as Parada[];
  }

  async getLatestLocations(): Promise<BusLocation[]> {
    return this.getBusesEnVivo(null);
  }

  async getEmpresas(): Promise<EmpresaListItem[]> {
    const { data: empresas, error } = await this.supabase
      .from('empresas')
      .select('id, nombre, logo_url, estado')
      .eq('estado', 'activo');
    if (error) throw error;
    if (!empresas?.length) return [];

    const empresaIds = empresas.map(e => e.id);

    const { data: rutas } = await this.supabase
      .from('rutas')
      .select('id, empresa_id, origen, destino')
      .in('empresa_id', empresaIds)
      .eq('estado', 'activa');

    const rutaIds = (rutas || []).map(r => r.id);

    const { data: calificaciones } = rutaIds.length
      ? await this.supabase.from('calificaciones').select('ruta_id, estrellas').in('ruta_id', rutaIds)
      : { data: [] as any[] };

    const { data: horarios } = rutaIds.length
      ? await this.supabase.from('horarios').select('ruta_id, frecuencia_minutos').in('ruta_id', rutaIds)
      : { data: [] as any[] };

    const rutaToEmpresa = new Map((rutas || []).map(r => [r.id, r.empresa_id]));

    return empresas.map(emp => {
      const empRutas = (rutas || []).filter(r => r.empresa_id === emp.id);
      const empRutaIds = new Set(empRutas.map(r => r.id));
      const empCalifs = (calificaciones || []).filter((c: any) => empRutaIds.has(c.ruta_id));
      const empHorarios = (horarios || []).filter((h: any) => empRutaIds.has(h.ruta_id));

      const ratingCount = empCalifs.length;
      const ratingAvg = ratingCount ? empCalifs.reduce((s: number, c: any) => s + c.estrellas, 0) / ratingCount : 0;
      const frecuencia = empHorarios.length ? Math.min(...empHorarios.map((h: any) => h.frecuencia_minutos)) : null;

      let badge: 'Popular' | 'Recomendada' | null = null;
      if (ratingAvg >= 4.5 && ratingCount >= 3) badge = 'Recomendada';
      else if (ratingCount >= 5) badge = 'Popular';

      return {
        id: emp.id,
        nombre: emp.nombre,
        logo_url: emp.logo_url,
        rutaResumen: empRutas.length ? `${empRutas[0].origen} ↔ ${empRutas[0].destino}` : 'Sin rutas activas',
        rutaCount: empRutas.length,
        frecuencia,
        ratingAvg: Math.round(ratingAvg * 10) / 10,
        ratingCount,
        badge,
      };
    }).sort((a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount);
  }

  subscribeToLocations(): Observable<Map<string, BusLocation>> {
    this.channel = this.supabase
      .channel('bus-locations-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'bus_locations' },
        (payload) => {
          const location = payload.new as BusLocation;
          // A quien no puede leer la fila (un invitado: bus_locations solo la
          // leen las empresas) le llega el aviso sin datos. Eso no es un bus:
          // se guardaba con id vacío y aparecía un bus "sin señal" falso.
          if (payload.errors?.length || !location?.bus_id || !location.timestamp
            || location.latitud == null || location.longitud == null) return;
          const current = this._busLocations.value;
          current.set(location.bus_id, location);
          this._busLocations.next(new Map(current));
        }
      )
      .subscribe();

    return this.busLocations$;
  }

  unsubscribe() {
    if (this.channel) {
      this.supabase.removeChannel(this.channel);
      this.channel = null;
    }
  }

  ngOnDestroy() {
    this.unsubscribe();
  }
}
