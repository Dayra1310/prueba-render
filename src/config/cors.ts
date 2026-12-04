import type { CorsOptions } from 'cors';
import type { IncomingMessage } from 'http';

export type OrigenesCors = true | string[];

export const METODOS_CORS = ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'];
export const CABECERAS_CORS = ['Content-Type', 'Authorization'];
export const CABECERAS_EXPUES_CORS = ['Retry-After'];

/**
 * Convierte el valor de CORS_ORIGIN en la opción `origin` de CORS.
 * `*` permite cualquier origen; si no, se usa la lista separada por comas.
 * La comparten las rutas HTTP (main.ts) y el canal WebSocket (AdaptadorSocketIo).
 */
export function origenesPermitidos(valor: string): OrigenesCors {
  if (valor.trim() === '*') {
    return true;
  }

  return valor
    .split(',')
    .map((origen) => origen.trim())
    .filter((origen) => origen.length > 0);
}

export function origenCorsAutorizado(
  origen: string,
  autorizados: OrigenesCors,
): boolean {
  return autorizados === true || autorizados.includes(origen);
}

export function crearOpcionesCors(
  autorizados: OrigenesCors,
  maxAge: number,
): CorsOptions {
  return {
    origin: (origen, callback) => {
      const permitido =
        typeof origen === 'string' &&
        origen.length > 0 &&
        origenCorsAutorizado(origen, autorizados);
      callback(null, permitido);
    },
    methods: METODOS_CORS,
    allowedHeaders: CABECERAS_CORS,
    exposedHeaders: CABECERAS_EXPUES_CORS,
    maxAge,
  };
}

export function validarOrigenSolicitudSocket(autorizados: OrigenesCors) {
  return (
    solicitud: Pick<IncomingMessage, 'headers'>,
    callback: (error: string | null | undefined, permitido: boolean) => void,
  ): void => {
    const origen = solicitud.headers.origin;
    callback(
      null,
      origen === undefined ||
        (origen.length > 0 && origenCorsAutorizado(origen, autorizados)),
    );
  };
}
