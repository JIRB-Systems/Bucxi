import { buscarRutasCtp, codigoCtpNormal, nombreCortoCtp, permisoVencido, RutaCtp } from './rutas-ctp';

describe('rutas del CTP', () => {
  const rutas: RutaCtp[] = [
    { c: '5', n: 'SAN JOSÉ - SAN PEDRO', v: null, l: null },
    { c: '500', n: 'SAN JOSÉ-LIBERIA Y VICEVERSA (SERVICIO REGULAR), SAN JOSÉ-PLAYAS DEL COCO Y VICEVERSA', v: '2028-09-30', l: null },
    { c: '501 A', n: 'SAN JOSE-SANTA CECILIA POR LIBERIA Y SANTA CECILIA- UPALA Y VICEVERSA', v: null, l: null },
    { c: '521', n: 'LIBERIA-LA CRUZ-PEÑAS BLANCAS Y VICEVERSA', v: '2025-01-01', l: 'PERMISO' },
    { c: '200', n: 'SAN JOSÉ - ALAJUELA - Y RAMALES: RAMAL 1: ALAJUELA – SAN JOSÉ POR PISTA', v: null, l: null },
  ];

  it('encuentra por número exacto primero', () => {
    expect(buscarRutasCtp(rutas, '521').map(r => r.c)).toEqual(['521']);
    expect(buscarRutasCtp(rutas, '5')[0].c).toBe('5');
  });

  it('trata "501A" y "501 a" como la misma ruta', () => {
    expect(buscarRutasCtp(rutas, '501a').map(r => r.c)).toEqual(['501 A']);
    expect(codigoCtpNormal('0501 a')).toBe('501A');
  });

  it('busca por palabras sin tildes', () => {
    expect(buscarRutasCtp(rutas, 'penas blancas').map(r => r.c)).toEqual(['521']);
    expect(buscarRutasCtp(rutas, 'liberia').map(r => r.c)).toContain('500');
  });

  it('arma un nombre corto con el primer recorrido', () => {
    expect(nombreCortoCtp(rutas[3].n)).toBe('Liberia – La Cruz – Peñas Blancas');
    expect(nombreCortoCtp(rutas[1].n)).toBe('San José – Liberia');
    expect(nombreCortoCtp(rutas[4].n)).toBe('San José – Alajuela');
  });

  it('marca el permiso vencido', () => {
    expect(permisoVencido(rutas[3], '2026-12-24')).toBeTrue();
    expect(permisoVencido(rutas[1], '2026-12-24')).toBeFalse();
    expect(permisoVencido(rutas[0], '2026-12-24')).toBeFalse();
  });
});
