import { origenesPermitidos } from '../../../src/config/cors';

describe('origenesPermitidos', () => {
  it('* permite cualquier origen', () => {
    expect(origenesPermitidos('*')).toBe(true);
    expect(origenesPermitidos(' * ')).toBe(true);
  });

  it('convierte la lista separada por comas, sin espacios ni vacíos', () => {
    expect(
      origenesPermitidos('http://localhost:4200, https://recepcion.hotel.com,'),
    ).toEqual(['http://localhost:4200', 'https://recepcion.hotel.com']);
  });
});
