import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  EVENTO_USUARIO_ACCESO_CAMBIADO,
  UsuarioAccesoCambiadoEvento,
} from '../usuario/eventos/usuario-acceso-cambiado.evento';
import { TiempoRealGateway } from './tiempo-real.gateway';

/**
 * Cierra las conexiones en tiempo real de un usuario cuando se desactiva su
 * cuenta o cambia su rol. Si el usuario sigue activo puede reconectarse y
 * el servidor lo ubica en las salas de su rol nuevo.
 */
@Injectable()
export class SesionesListener {
  private readonly logger = new Logger(SesionesListener.name);

  constructor(private readonly gateway: TiempoRealGateway) {}

  @OnEvent(EVENTO_USUARIO_ACCESO_CAMBIADO)
  alCambiarAcceso(evento: UsuarioAccesoCambiadoEvento): void {
    try {
      this.gateway.desconectarUsuario(evento.usuarioId, evento.motivo);
    } catch (error) {
      this.logger.error(
        `No se pudieron cerrar las conexiones del usuario ${evento.usuarioId}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
