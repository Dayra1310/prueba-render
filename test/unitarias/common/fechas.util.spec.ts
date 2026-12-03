import { BadRequestException } from '@nestjs/common';
import {
  aFechaISO,
  calcularNoches,
  estaDentroDelRango,
  validarRangoFechas,
} from '../../../src/common/utils/fechas.util';

describe('fechas.util', () => {
  it('conserva las fechas YYYY-MM-DD sin desfase de zona horaria', () => {
    expect(aFechaISO('2026-01-10')).toBe('2026-01-10');
  });

  it('convierte un Date usando el día calendario local', () => {
    expect(aFechaISO(new Date(2026, 0, 10, 23, 30))).toBe('2026-01-10');
  });

  it('calcula las noches entre dos fechas', () => {
    expect(calcularNoches('2026-01-10', '2026-01-13')).toBe(3);
    expect(calcularNoches('2026-03-07', '2026-03-09')).toBe(2);
  });

  it('rechaza rangos donde la salida no es posterior a la entrada', () => {
    expect(() => validarRangoFechas('2026-01-10', '2026-01-10')).toThrow(
      BadRequestException,
    );
    expect(() => validarRangoFechas('2026-01-12', '2026-01-10')).toThrow(
      BadRequestException,
    );
    expect(validarRangoFechas('2026-01-10', '2026-01-11')).toBe(1);
  });

  it('incluye ambos extremos al comprobar si una fecha está en el rango', () => {
    expect(
      estaDentroDelRango(new Date(2026, 0, 10, 8), '2026-01-10', '2026-01-12'),
    ).toBe(true);
    expect(
      estaDentroDelRango(new Date(2026, 0, 12, 11), '2026-01-10', '2026-01-12'),
    ).toBe(true);
    expect(
      estaDentroDelRango(new Date(2026, 0, 13, 0), '2026-01-10', '2026-01-12'),
    ).toBe(false);
    expect(
      estaDentroDelRango(new Date(2026, 0, 9, 23), '2026-01-10', '2026-01-12'),
    ).toBe(false);
  });
});
