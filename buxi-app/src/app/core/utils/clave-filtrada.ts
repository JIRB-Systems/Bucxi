// ¿Esta contraseña ya apareció en alguna filtración de datos?
//
// Supabase solo hace esta revisión en el plan Pro, así que la hace la app con
// la API de Pwned Passwords de Have I Been Pwned. La contraseña nunca sale del
// dispositivo: se manda solo el comienzo (5 caracteres) de su SHA-1 y el resto
// se compara acá. Con "Add-Padding" todas las respuestas pesan parecido, así
// que ni el tamaño de la respuesta da pistas.
//
// Si el servicio no contesta, no se frena a nadie: devuelve null y la cuenta
// se crea igual. Las claves temporales que genera un administrador no pasan
// por acá: son al azar (ver clave.ts).

const API = 'https://api.pwnedpasswords.com/range/';
const ESPERA_MS = 5000;

export const MENSAJE_CLAVE_FILTRADA =
  'Esa contraseña apareció en filtraciones de datos de otros sitios. Elegí otra.';

async function sha1Hex(texto: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

// AbortSignal.timeout no existe en WebViews de Android viejos.
function conTiempo(): AbortSignal | undefined {
  return typeof AbortSignal !== 'undefined' && typeof (AbortSignal as any).timeout === 'function'
    ? (AbortSignal as any).timeout(ESPERA_MS) as AbortSignal
    : undefined;
}

// Cuántas veces aparece en filtraciones (0 = ninguna), o null si no se pudo saber.
export async function vecesFiltrada(clave: string, buscar: typeof fetch = fetch): Promise<number | null> {
  if (!clave) return 0;
  try {
    const hash = await sha1Hex(clave);
    const resto = hash.slice(5);
    const res = await buscar(API + hash.slice(0, 5), {
      headers: { 'Add-Padding': 'true' },
      signal: conTiempo(),
    });
    if (!res.ok) return null;
    for (const linea of (await res.text()).split('\n')) {
      const [sufijo, veces] = linea.trim().split(':');
      // Las líneas de relleno vienen con 0: no cuentan.
      if (sufijo?.toUpperCase() === resto) return parseInt(veces, 10) || 0;
    }
    return 0;
  } catch {
    return null;
  }
}

export async function claveFiltrada(clave: string, buscar: typeof fetch = fetch): Promise<boolean> {
  return ((await vecesFiltrada(clave, buscar)) ?? 0) > 0;
}
