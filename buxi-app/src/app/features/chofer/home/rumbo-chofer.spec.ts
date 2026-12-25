import { rumboGpsFiable } from './rumbo-chofer';

describe('Rumbo del GPS del chofer', () => {
  it('en marcha le cree al GPS', () => {
    expect(rumboGpsFiable(303, 11)).toBeTrue();
    expect(rumboGpsFiable(0, 1)).toBeTrue();
  });

  it('con el bus quieto descarta el rumbo, que es ruido', () => {
    // Lectura real del emulador con el bus parado: 0,00015 m/s y 357,7°.
    expect(rumboGpsFiable(357.7, 0.00015)).toBeFalse();
    expect(rumboGpsFiable(120, 0)).toBeFalse();
    expect(rumboGpsFiable(90, 0.9)).toBeFalse();
  });

  it('sin rumbo no hay nada que usar', () => {
    expect(rumboGpsFiable(null, 12)).toBeFalse();
    expect(rumboGpsFiable(undefined, 12)).toBeFalse();
    expect(rumboGpsFiable(NaN, 12)).toBeFalse();
  });

  it('sin dato de velocidad usa el rumbo tal cual', () => {
    expect(rumboGpsFiable(45, null)).toBeTrue();
    expect(rumboGpsFiable(45, undefined)).toBeTrue();
    expect(rumboGpsFiable(45, NaN)).toBeTrue();
  });
});
