-- El mapa del pasajero mostraba hasta 15 minutos un bus que ya había
-- terminado su viaje: buses_en_vivo devolvía la última posición de cualquier
-- bus 'activo' o 'en_ruta'. Al terminar el viaje la app del chofer pasa el bus
-- a 'activo', así que ahora solo se devuelven los buses 'en_ruta'.
-- El resto es igual a 20261115120000 (misma firma: alcanza con replace).

create or replace function public.buses_en_vivo(
  p_ruta_id uuid default null,
  p_max_age_minutes integer default 15
)
returns table (
  id uuid,
  bus_id uuid,
  latitud double precision,
  longitud double precision,
  velocidad double precision,
  heading double precision,
  "timestamp" timestamptz,
  anomalo boolean,
  placa text,
  numero_unidad text,
  empresa_id uuid,
  empresa_nombre text,
  empresa_color text,
  ruta_id uuid,
  ruta_nombre text,
  ruta_color text,
  bus_color text,
  modelo text,
  retraso_min integer,
  ocupacion text
)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.bus_id, l.latitud, l.longitud, l.velocidad, l.heading, l."timestamp", l.anomalo,
         b.placa, b.numero_unidad, b.empresa_id, e.nombre, e.color_bus, b.ruta_id, r.nombre, r.color,
         b.color_bus, coalesce(b.modelo_bus, e.modelo_bus), t.retraso,
         case when b.ocupacion_en > now() - interval '90 minutes' then b.ocupacion end
  from (
    select distinct on (bl.bus_id) bl.*
    from public.bus_locations bl
    where bl."timestamp" > now() - make_interval(mins => least(greatest(p_max_age_minutes, 1), 60))
    order by bl.bus_id, bl."timestamp" desc
  ) l
  join public.buses b on b.id = l.bus_id
  join public.empresas e on e.id = b.empresa_id and e.estado = 'activo'
  left join public.rutas r on r.id = b.ruta_id
  left join lateral (
    select round(d.diff)::integer as retraso
    from public.viajes v
    cross join lateral (
      select extract(epoch from ((v.inicio at time zone 'America/Costa_Rica')::time - s.hora)) / 60.0 as diff
      from public.horario_salidas s
      where s.ruta_id = coalesce(v.ruta_id, b.ruta_id)
        and s.dia = case extract(dow from (v.inicio at time zone 'America/Costa_Rica'))
                      when 0 then 'domingo' when 6 then 'sabado' else 'lunes_viernes' end
      order by abs(extract(epoch from ((v.inicio at time zone 'America/Costa_Rica')::time - s.hora)))
      limit 1
    ) d
    where v.bus_id = b.id
      and v.estado = 'en_curso'
      and v.inicio > now() - interval '8 hours'
      and abs(d.diff) <= 30
    order by v.inicio desc
    limit 1
  ) t on true
  where b.estado = 'en_ruta'
    and (p_ruta_id is null or b.ruta_id = p_ruta_id);
$$;

revoke execute on function public.buses_en_vivo(uuid, integer) from public;
grant execute on function public.buses_en_vivo(uuid, integer) to anon, authenticated;
