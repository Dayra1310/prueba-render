/** Espacio de nombres de Socket.IO del canal en tiempo real. */
export const NAMESPACE_TIEMPO_REAL = '/tiempo-real';

/** Sala a la que se une todo el personal autenticado. */
export const SALA_PERSONAL = 'personal';

/** Evento que recibe el cliente cuando cambia la ocupación de una habitación. */
export const EVENTO_OCUPACION_ACTUALIZADA = 'ocupacion.actualizada';

/** Mensaje con el que se rechaza una conexión sin credenciales válidas. */
export const MENSAJE_NO_AUTORIZADO = 'No autorizado';

/** Evento que recibe la sala de administración con cada alerta operativa. */
export const EVENTO_ALERTA_OPERATIVA = 'alerta.operativa';

/** Mensaje que envía el cliente para pedir unirse a una sala. */
export const MENSAJE_UNIRSE_SALA = 'sala.unirse';

/** Respuesta cuando un usuario pide una sala que no le corresponde. */
export const MENSAJE_SALA_NO_PERMITIDA = 'No tienes permiso para esta sala';

/** Sala de cada rol (`rol:ADMIN`, `rol:RECEPCIONISTA`). La asigna el servidor. */
export const salaDeRol = (rol: string): string => `rol:${rol}`;

/** Sala individual de cada usuario, para cerrar todas sus conexiones a la vez. */
export const salaDeUsuario = (usuarioId: number): string =>
  `usuario:${usuarioId}`;

/** Evento que recibe un usuario justo antes de que el servidor cierre su conexión. */
export const EVENTO_SESION_CERRADA = 'sesion.cerrada';
