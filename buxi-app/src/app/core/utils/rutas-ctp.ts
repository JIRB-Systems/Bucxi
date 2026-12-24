import { tituloAresep } from './aresep';

// Catálogo oficial de rutas regulares del CTP (solo las activas). Lo genera
// `npm run rutas-ctp` en assets/datos/rutas-ctp.json: viaja con la app y se
// pide recién cuando una empresa abre el formulario de rutas.
export interface RutaCtp {
  c: string;          // número oficial, ej. "521" o "INTERLINEA I-1"
  n: string;          // descripción del CTP, en mayúsculas
  v: string | null;   // vencimiento del permiso (AAAA-MM-DD)
  l: string | null;   // condición legal, ej. "PERMISO"
}

export interface CatalogoCtp { descargado: string; rutas: RutaCtp[]; }

let catalogo: Promise<CatalogoCtp> | null = null;

export function cargarRutasCtp(): Promise<CatalogoCtp> {
  catalogo ??= fetch('assets/datos/rutas-ctp.json')
    .then(r => { if (!r.ok) throw new Error(`catálogo del CTP: ${r.status}`); return r.json(); })
    .catch(e => { catalogo = null; throw e; });
  return catalogo;
}

function plano(t: string): string {
  return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

// "501 A", "501A" y "0501a" son la misma ruta.
export function codigoCtpNormal(c: string | null | undefined): string {
  return (c || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/^0+(?=\d)/, '');
}

// "SAN JOSÉ - ALAJUELA - Y RAMALES: RAMAL 1: …" → "San José – Alajuela".
// La descripción del CTP enumera ramales y sentidos; para el nombre de la ruta
// alcanza con el primer recorrido.
export function nombreCortoCtp(descripcion: string): string {
  let t = descripcion.split(/[:;(]/)[0];
  t = t.split(/,\s*/)[0];
  t = t.replace(/\bY\s+(VICEVERSA|RAMALES)\b.*$/i, '').replace(/[\s\-–]+$/, '');
  return tituloAresep(t);
}

// Búsqueda por número ("521", "5") o por palabras ("liberia cruz"), sin tildes.
// Primero el número exacto, después los que empiezan igual y por último los que
// tienen las palabras en la descripción.
export function buscarRutasCtp(rutas: RutaCtp[], consulta: string, max = 8): RutaCtp[] {
  const q = plano(consulta.trim());
  if (q.length < 1) return [];
  const qCodigo = codigoCtpNormal(q);
  const palabras = q.split(/\s+/).filter(Boolean);
  const puntaje = (r: RutaCtp): number => {
    const cod = codigoCtpNormal(r.c);
    if (qCodigo && cod === qCodigo) return 0;
    if (qCodigo && /\d/.test(qCodigo) && cod.startsWith(qCodigo)) return 1;
    const texto = plano(r.n);
    if (palabras.every(p => texto.includes(p))) return texto.startsWith(palabras[0]) ? 2 : 3;
    return -1;
  };
  return rutas
    .map(r => ({ r, p: puntaje(r) }))
    .filter(x => x.p >= 0)
    .sort((a, b) => a.p - b.p || codigoCtpNormal(a.r.c).length - codigoCtpNormal(b.r.c).length)
    .slice(0, max)
    .map(x => x.r);
}

export function permisoVencido(r: RutaCtp, hoy = new Date().toISOString().slice(0, 10)): boolean {
  return !!r.v && r.v < hoy;
}
