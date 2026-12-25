// Cuándo creerle al rumbo que da el GPS.
//
// Con el bus detenido (una parada, un semáforo) el GPS sigue reportando un
// rumbo, pero es ruido: cualquier valor entre 0 y 360. Si se usa, el bus gira
// sobre sí mismo en la pantalla del chofer y, como ese rumbo es el que se
// manda al servidor, también en el mapa de los pasajeros. Por debajo de esta
// velocidad (unos 4 km/h) el rumbo se saca del desplazamiento, que ya ignora
// los saltos de menos de 5 m, o se conserva el último.
export const VELOCIDAD_MIN_RUMBO_MS = 1;

export function rumboGpsFiable(
  rumbo: number | null | undefined,
  velocidadMs: number | null | undefined,
): rumbo is number {
  if (rumbo === null || rumbo === undefined || isNaN(rumbo)) return false;
  // Sin dato de velocidad no hay con qué dudar del rumbo.
  if (velocidadMs === null || velocidadMs === undefined || isNaN(velocidadMs)) return true;
  return velocidadMs >= VELOCIDAD_MIN_RUMBO_MS;
}
