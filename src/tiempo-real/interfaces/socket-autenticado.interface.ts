import { DefaultEventsMap, Socket } from 'socket.io';
import { UsuarioAutenticado } from '../../auth/interfaces/usuario-autenticado.interface';

/** Datos que el servidor guarda en cada conexión tras autenticarla. */
export interface DatosSocket {
  usuario: UsuarioAutenticado;
}

/** Socket de Socket.IO cuyo usuario ya fue validado en el handshake. */
export type SocketAutenticado = Socket<
  DefaultEventsMap,
  DefaultEventsMap,
  DefaultEventsMap,
  DatosSocket
>;
