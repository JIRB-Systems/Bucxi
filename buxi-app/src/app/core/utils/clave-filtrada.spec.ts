import { claveFiltrada, vecesFiltrada } from './clave-filtrada';

// SHA-1 de "password": 5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8.
const PREFIJO = '5BAA6';
const RESTO = '1E4C9B93F3F0682250B6CF8331B7EE68FD8';

function respuesta(cuerpo: string, ok = true) {
  const llamadas: string[] = [];
  const buscar = ((url: string) => {
    llamadas.push(url);
    return Promise.resolve(new Response(cuerpo, { status: ok ? 200 : 503 }));
  }) as unknown as typeof fetch;
  return { buscar, llamadas };
}

describe('clave-filtrada', () => {
  it('manda solo los 5 primeros caracteres del hash', async () => {
    const { buscar, llamadas } = respuesta(`${RESTO}:52\r\n`);
    await vecesFiltrada('password', buscar);
    expect(llamadas).toEqual([`https://api.pwnedpasswords.com/range/${PREFIJO}`]);
    expect(llamadas[0]).not.toContain(RESTO);
  });

  it('reconoce una contraseña filtrada', async () => {
    const { buscar } = respuesta(`0018A45C4D1DEF81644B54AB7F969B88D65:3\r\n${RESTO}:52373976\r\n`);
    expect(await vecesFiltrada('password', buscar)).toBe(52373976);
    expect(await claveFiltrada('password', buscar)).toBeTrue();
  });

  it('no cuenta las líneas de relleno', async () => {
    const { buscar } = respuesta(`${RESTO}:0\r\n`);
    expect(await claveFiltrada('password', buscar)).toBeFalse();
  });

  it('una contraseña que no aparece pasa', async () => {
    const { buscar } = respuesta('0018A45C4D1DEF81644B54AB7F969B88D65:3\r\n');
    expect(await vecesFiltrada('password', buscar)).toBe(0);
  });

  it('si el servicio falla no frena a nadie', async () => {
    const caido = (() => Promise.reject(new Error('sin red'))) as unknown as typeof fetch;
    expect(await vecesFiltrada('password', caido)).toBeNull();
    expect(await claveFiltrada('password', caido)).toBeFalse();
    expect(await vecesFiltrada('password', respuesta('', false).buscar)).toBeNull();
  });
});
