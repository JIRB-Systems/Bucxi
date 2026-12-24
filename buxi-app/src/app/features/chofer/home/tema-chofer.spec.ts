import { alturaDelSol, esDeDia, guardarTema, leerTema } from './tema-chofer';

// Horas de Costa Rica (UTC-6).
const cr = (dia: string, hora: string) => new Date(`${dia}T${hora}:00-06:00`);

describe('Tema del chofer', () => {
  afterEach(() => localStorage.removeItem('buxci.chofer-tema.v1'));

  it('de día y de noche en San José', () => {
    expect(esDeDia(cr('2026-12-24', '12:00'))).toBeTrue();
    expect(esDeDia(cr('2026-12-24', '20:00'))).toBeFalse();
    expect(esDeDia(cr('2026-12-24', '04:30'))).toBeFalse();
  });

  it('sigue el corrimiento del año: a las 5:35 hay sol en junio y no en enero', () => {
    expect(esDeDia(cr('2026-06-21', '05:35'))).toBeTrue();
    expect(esDeDia(cr('2026-01-20', '05:35'))).toBeFalse();
  });

  it('el sol del mediodía de junio pasa casi por encima', () => {
    expect(alturaDelSol(cr('2026-06-21', '11:38'), 9.93, -84.08)).toBeGreaterThan(75);
  });

  it('guarda lo elegido y descarta un valor raro', () => {
    expect(leerTema()).toBe('auto');
    guardarTema('noche');
    expect(leerTema()).toBe('noche');
    localStorage.setItem('buxci.chofer-tema.v1', 'x');
    expect(leerTema()).toBe('auto');
  });
});
