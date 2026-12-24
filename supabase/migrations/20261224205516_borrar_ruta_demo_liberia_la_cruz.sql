-- La ruta "Liberia- La Cruz" de TransBuxi Demo duplicaba la "Liberia - La Cruz"
-- de Transtusa (la real, con precio y bus): en el mapa del pasajero salían las
-- dos. Se borró el 2026-12-24 desde el editor SQL, con sus 2 paradas, sus 26
-- salidas de ejemplo y un favorito (las tres tablas borran en cascada).
-- Respaldo fuera del repo: Documentos/Buxci respaldos/2026-12-24 ruta demo Liberia- La Cruz.json
-- Si se corre de nuevo no hace nada: la ruta ya no existe.
delete from public.rutas
where id = '54afdad1-322f-45a6-bc33-9be81f111917'
  and nombre = 'Liberia- La Cruz'
  and empresa_id = (select id from public.empresas where nombre = 'TransBuxi Demo');
