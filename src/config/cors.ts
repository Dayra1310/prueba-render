/**
 * Convierte el valor de CORS_ORIGIN en la opción `origin` de CORS.
 * `*` permite cualquier origen; si no, se usa la lista separada por comas.
 * La comparten las rutas HTTP (main.ts) y el canal WebSocket (AdaptadorSocketIo).
 */
export function origenesPermitidos(valor: string): true | string[] {
  if (valor.trim() === '*') {
    return true;
  }

  return valor
    .split(',')
    .map((origen) => origen.trim())
    .filter((origen) => origen.length > 0);
}
