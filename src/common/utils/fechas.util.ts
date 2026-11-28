import { BadRequestException } from '@nestjs/common';

const MS_POR_DIA = 1000 * 60 * 60 * 24;

/** Formato de las columnas DATE de MySQL: YYYY-MM-DD. */
export const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Normaliza una fecha al formato YYYY-MM-DD usando el calendario local,
 * igual que hace TypeORM al guardar e hidratar columnas de tipo DATE.
 * Los textos que ya vienen como YYYY-MM-DD se devuelven sin cambios para
 * evitar el desfase de un día que produce `new Date('YYYY-MM-DD')` (UTC).
 */
export function aFechaISO(valor: string | Date): string {
  if (typeof valor === 'string' && FORMATO_FECHA.test(valor)) {
    return valor;
  }

  const fecha = valor instanceof Date ? valor : new Date(valor);
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');

  return `${anio}-${mes}-${dia}`;
}

function aDiaUtc(valor: string | Date): number {
  const [anio, mes, dia] = aFechaISO(valor).split('-').map(Number);
  return Date.UTC(anio, mes - 1, dia);
}

/** Cantidad de noches entre dos fechas (puede ser 0 o negativa). */
export function calcularNoches(
  fechaEntrada: string | Date,
  fechaSalida: string | Date,
): number {
  return Math.round(
    (aDiaUtc(fechaSalida) - aDiaUtc(fechaEntrada)) / MS_POR_DIA,
  );
}

/** Valida que la salida sea posterior a la entrada y devuelve las noches. */
export function validarRangoFechas(
  fechaEntrada: string | Date,
  fechaSalida: string | Date,
): number {
  const noches = calcularNoches(fechaEntrada, fechaSalida);

  if (noches <= 0) {
    throw new BadRequestException(
      'La fecha de salida debe ser posterior a la fecha de entrada',
    );
  }

  return noches;
}

/** Indica si una fecha (día calendario local) está dentro del rango, ambos extremos incluidos. */
export function estaDentroDelRango(
  fecha: string | Date,
  desde: string | Date,
  hasta: string | Date,
): boolean {
  const dia = aFechaISO(fecha);
  return dia >= aFechaISO(desde) && dia <= aFechaISO(hasta);
}

/** Suma (o resta) días a una fecha y la devuelve como YYYY-MM-DD. */
export function sumarDias(fecha: string | Date, dias: number): string {
  const [anio, mes, dia] = aFechaISO(fecha).split('-').map(Number);
  const resultado = new Date(Date.UTC(anio, mes - 1, dia + dias));
  return resultado.toISOString().slice(0, 10);
}
