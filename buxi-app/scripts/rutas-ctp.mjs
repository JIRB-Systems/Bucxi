// Baja el catálogo oficial de rutas regulares del CTP (datos abiertos, licencia
// PDDL) y lo deja en src/assets/datos/rutas-ctp.json para el formulario de
// rutas del panel de empresa.
//
//   npm run rutas-ctp
//
// Solo quedan las rutas ACTIVAS: las fusionadas e inactivas no se pueden
// operar. Volver a correrlo cuando el CTP publique cambios (no hay fecha fija);
// el archivo lleva la fecha de la descarga.

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const FUENTE = 'https://consejodetransportepublico.opendata.junar.com/rest/datastreams/280473/data.csv';
const DESTINO = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'assets', 'datos', 'rutas-ctp.json');
const MINIMO = 300; // hoy son ~490 activas; menos es una descarga cortada

// CSV con comillas: una coma dentro de "..." no separa columnas.
function parsearCsv(texto) {
  const filas = [];
  let fila = [], campo = '', comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ',') { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      fila.push(campo); filas.push(fila); fila = []; campo = '';
    } else campo += c;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  return filas.filter(f => f.some(x => x.trim()));
}

const res = await fetch(FUENTE, { headers: { 'User-Agent': 'Buxci/1.0 (buxci.com)' }, signal: AbortSignal.timeout(60_000) });
if (!res.ok) throw new Error(`El CTP respondió ${res.status}`);
const [encabezado, ...filas] = parsearCsv((await res.text()).replace(/^\uFEFF/, ''));
const col = nombre => {
  const i = encabezado.findIndex(h => h.trim().toLowerCase() === nombre.toLowerCase());
  if (i < 0) throw new Error(`Falta la columna "${nombre}" en el CSV del CTP: ${encabezado.join(' | ')}`);
  return i;
};
const C = { ruta: col('Ruta'), desc: col('Descripción'), estado: col('Estado'), legal: col('Condición Legal'), vence: col('Vencimiento Ruta') };

const vistas = new Set();
const rutas = [];
for (const f of filas) {
  if ((f[C.estado] || '').trim().toUpperCase() !== 'ACTIVO') continue;
  const codigo = (f[C.ruta] || '').trim().replace(/\s+/g, ' ');
  const nombre = (f[C.desc] || '').trim().replace(/\s+/g, ' ');
  if (!codigo || !nombre || vistas.has(codigo)) continue;
  vistas.add(codigo);
  const vence = (f[C.vence] || '').slice(0, 10);
  rutas.push({
    c: codigo,
    n: nombre,
    // 0001-01-01 es "sin dato" en el CTP.
    v: /^\d{4}-\d{2}-\d{2}$/.test(vence) && !vence.startsWith('0001') ? vence : null,
    l: (f[C.legal] || '').trim() || null,
  });
}
if (rutas.length < MINIMO) throw new Error(`Solo ${rutas.length} rutas activas: la descarga parece incompleta. No se tocó el archivo.`);

const numero = c => parseInt(c, 10) || 0;
rutas.sort((a, b) => numero(a.c) - numero(b.c) || a.c.localeCompare(b.c, 'es'));

mkdirSync(dirname(DESTINO), { recursive: true });
writeFileSync(DESTINO, JSON.stringify({
  fuente: 'Consejo de Transporte Público (CTP), catálogo de rutas regulares. Datos abiertos, licencia PDDL.',
  descargado: new Date().toISOString().slice(0, 10),
  rutas,
}) + '\n');
console.log(`${rutas.length} rutas activas → ${DESTINO}`);
