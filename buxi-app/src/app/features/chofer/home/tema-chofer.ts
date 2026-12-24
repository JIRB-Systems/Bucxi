// Modo día y noche de la pantalla del chofer.
//
// Costa Rica está cerca del ecuador, pero la salida del sol igual se corre
// media hora entre junio y enero. En vez de una hora fija se calcula la altura
// del sol donde está el bus: sin red, sin permisos y sin sensor de luz.

export type TemaChofer = 'auto' | 'dia' | 'noche';

const CLAVE = 'buxci.chofer-tema.v1';

export function leerTema(): TemaChofer {
  try {
    const t = localStorage.getItem(CLAVE);
    return t === 'dia' || t === 'noche' ? t : 'auto';
  } catch {
    return 'auto';
  }
}

export function guardarTema(tema: TemaChofer): void {
  try { localStorage.setItem(CLAVE, tema); } catch { /* sin almacenamiento: dura lo que dura la pantalla */ }
}

const RAD = Math.PI / 180;

/** Altura del sol sobre el horizonte, en grados (error menor a medio grado). */
export function alturaDelSol(fecha: Date, lat: number, lng: number): number {
  const d = fecha.getTime() / 86400000 - 10957.5; // días desde el 1 ene 2000, 12:00 UTC
  const anomalia = (357.529 + 0.98560028 * d) * RAD;
  const eclip = (280.459 + 0.98564736 * d + 1.915 * Math.sin(anomalia) + 0.02 * Math.sin(2 * anomalia)) * RAD;
  const oblicuidad = 23.439 * RAD;
  const declinacion = Math.asin(Math.sin(oblicuidad) * Math.sin(eclip));
  const ascension = Math.atan2(Math.cos(oblicuidad) * Math.sin(eclip), Math.cos(eclip));
  const horario = (280.46062 + 360.98564737 * d + lng) * RAD - ascension;
  return Math.asin(
    Math.sin(lat * RAD) * Math.sin(declinacion)
    + Math.cos(lat * RAD) * Math.cos(declinacion) * Math.cos(horario),
  ) / RAD;
}

/** ¿Hay sol? Sin posición todavía, se usa San José. */
export function esDeDia(fecha: Date, lat = 9.93, lng = -84.08): boolean {
  return alturaDelSol(fecha, lat, lng) > 0;
}
