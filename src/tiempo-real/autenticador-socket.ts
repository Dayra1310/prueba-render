import { Injectable } from '@nestjs/common';
import { ExtendedError } from 'socket.io';
import { AuthService } from '../auth/auth.service';
import { SocketAutenticado } from './interfaces/socket-autenticado.interface';
import { MENSAJE_NO_AUTORIZADO } from './tiempo-real.constantes';

type Siguiente = (error?: ExtendedError) => void;

/**
 * Autentica las conexiones WebSocket en el handshake, antes de que el socket
 * quede conectado. Usa AuthService.validarToken, la misma regla de las rutas
 * HTTP: token válido y usuario existente y activo.
 */
@Injectable()
export class AutenticadorSocket {
  constructor(private readonly authService: AuthService) {}

  /**
   * El token se envía en `auth.token` (forma recomendada en Socket.IO) o en la
   * cabecera `Authorization: Bearer <token>`.
   */
  extraerToken(socket: SocketAutenticado): string | undefined {
    const desdeAuth: unknown = socket.handshake.auth?.token;

    if (typeof desdeAuth === 'string' && desdeAuth.trim() !== '') {
      return desdeAuth.replace(/^Bearer\s+/i, '').trim();
    }

    const [tipo, token] =
      socket.handshake.headers.authorization?.split(' ') ?? [];
    return tipo === 'Bearer' ? token : undefined;
  }

  /**
   * Middleware de Socket.IO. Si las credenciales no son válidas, rechaza la
   * conexión: el cliente recibe `connect_error` con el mensaje «No autorizado»
   * y el motivo en `data.motivo`.
   */
  middleware(): (socket: SocketAutenticado, siguiente: Siguiente) => void {
    return (socket, siguiente) => {
      this.authService
        .validarToken(this.extraerToken(socket))
        .then((usuario) => {
          socket.data.usuario = usuario;
          siguiente();
        })
        .catch((error: Error) => {
          const rechazo: ExtendedError = new Error(MENSAJE_NO_AUTORIZADO);
          rechazo.data = { motivo: error.message };
          siguiente(rechazo);
        });
    };
  }
}
