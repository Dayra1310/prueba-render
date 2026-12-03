import {
  BadRequestException,
  ValidationError,
  ValidationPipe,
} from '@nestjs/common';
import { WsException } from '@nestjs/websockets';

type Traductor = (propiedad: string, valor: string) => string;

/**
 * Traducción de los mensajes por defecto de class-validator. Cada entrada
 * reconoce el texto en inglés de una restricción (y extrae su valor si lo
 * tiene). Los mensajes personalizados de los DTOs no coinciden con estos
 * patrones y se devuelven sin cambios.
 */
const TRADUCCIONES: Record<string, [RegExp, Traductor]> = {
  isString: [/must be a string$/, (p) => `${p} debe ser un texto`],
  isNotEmpty: [/should not be empty$/, (p) => `${p} no puede estar vacío`],
  maxLength: [
    /must be shorter than or equal to (\d+) characters$/,
    (p, n) => `${p} debe tener como máximo ${n} caracteres`,
  ],
  minLength: [
    /must be longer than or equal to (\d+) characters$/,
    (p, n) => `${p} debe tener al menos ${n} caracteres`,
  ],
  isInt: [
    /must be an integer number$/,
    (p) => `${p} debe ser un número entero`,
  ],
  min: [
    /must not be less than (.+)$/,
    (p, n) => `${p} no puede ser menor que ${n}`,
  ],
  max: [
    /must not be greater than (.+)$/,
    (p, n) => `${p} no puede ser mayor que ${n}`,
  ],
  isNumber: [
    /must be a number conforming to the specified constraints$/,
    (p) => `${p} debe ser un número`,
  ],
  isEmail: [
    /must be an email$/,
    (p) => `${p} debe ser un correo electrónico válido`,
  ],
  isDateString: [
    /must be a valid ISO 8601 date string$/,
    (p) => `${p} debe ser una fecha válida`,
  ],
  isEnum: [
    /must be one of the following values: (.+)$/,
    (p, valores) => `${p} debe ser uno de estos valores: ${valores}`,
  ],
  isBoolean: [/must be a boolean value$/, (p) => `${p} debe ser true o false`],
  matches: [
    /must match .+ regular expression$/,
    (p) => `${p} no tiene el formato esperado`,
  ],
  whitelistValidation: [
    /should not exist$/,
    (p) => `la propiedad ${p} no está permitida`,
  ],
};

export function traducirMensaje(
  restriccion: string,
  propiedad: string,
  mensaje: string,
): string {
  const traduccion = TRADUCCIONES[restriccion];
  const coincidencia = traduccion?.[0].exec(mensaje);

  return traduccion && coincidencia
    ? traduccion[1](propiedad, coincidencia[1])
    : mensaje;
}

/** Aplana los errores (incluidos los anidados) en mensajes en español. */
export function mensajesDeValidacion(
  errores: ValidationError[],
  prefijo = '',
): string[] {
  return errores.flatMap((error) => {
    const propiedad = prefijo ? `${prefijo}.${error.property}` : error.property;

    const propios = Object.entries(error.constraints ?? {}).map(
      ([restriccion, mensaje]) =>
        traducirMensaje(restriccion, propiedad, mensaje),
    );

    return [
      ...propios,
      ...mensajesDeValidacion(error.children ?? [], propiedad),
    ];
  });
}

/** ValidationPipe global de la API (ver main.ts). */
export function crearPipeValidacion(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errores) =>
      new BadRequestException(mensajesDeValidacion(errores)),
  });
}

/**
 * ValidationPipe para los mensajes del canal WebSocket. Igual que el de HTTP,
 * pero el error se devuelve como WsException: el cliente lo recibe en el
 * evento `exception` como `{ status: 'error', message: [...] }`, con los
 * mensajes en español.
 */
export function crearPipeValidacionWs(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errores) =>
      // Misma forma que los demás errores del canal: { status, message }.
      new WsException({
        status: 'error',
        message: mensajesDeValidacion(errores),
      }),
  });
}
