-- ¿El bus tiene aire acondicionado? Lo marca la empresa en su panel, bus por
-- bus. null = no lo indicó, que es como quedan todos los buses que ya existen:
-- el pasajero no ve nada, para no prometer un aire que el bus no tiene.
alter table public.buses add column if not exists aire_acondicionado boolean;

comment on column public.buses.aire_acondicionado is
  'Lo marca la empresa. true = tiene aire acondicionado, false = no tiene, null = no lo indicó.';

-- buses_en_vivo lo devuelve para la ficha del bus del pasajero (sin cuenta no
-- se puede leer la tabla de buses). Cambia la tabla que devuelve la función,
-- así que no alcanza con replace: se borra y se crea, como en 20261115120000.
-- El resto es igual a 20261224195759.
drop function if exists public.buses_en_vivo(uuid, integer);

create function public.buses_en_vivo(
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
  ocupacion text,
  aire_acondicionado boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.bus_id, l.latitud, l.longitud, l.velocidad, l.heading, l."timestamp", l.anomalo,
         b.placa, b.numero_unidad, b.empresa_id, e.nombre, e.color_bus, b.ruta_id, r.nombre, r.color,
         b.color_bus, coalesce(b.modelo_bus, e.modelo_bus), t.retraso,
         case when b.ocupacion_en > now() - interval '90 minutes' then b.ocupacion end,
         b.aire_acondicionado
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
