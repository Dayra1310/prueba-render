import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  EVENTO_ESTADIA_CAMBIADA,
  EstadiaCambiadaEvento,
} from '../estadia/eventos/estadia-cambiada.evento';
import { aOcupacionActualizada } from './ocupacion.mapper';
import { TiempoRealGateway } from './tiempo-real.gateway';

/**
 * Escucha los cambios de las estadías y los retransmite por WebSocket.
 * Separa el dominio (EstadiaService no conoce el canal en tiempo real) de la
 * forma de notificar.
 */
@Injectable()
export class OcupacionListener {
  private readonly logger = new Logger(OcupacionListener.name);

  constructor(private readonly gateway: TiempoRealGateway) {}

  @OnEvent(EVENTO_ESTADIA_CAMBIADA)
  alCambiarEstadia(evento: EstadiaCambiadaEvento): void {
    // La operación ya quedó confirmada: un fallo al notificar se registra,
    // pero no debe afectar la respuesta HTTP de quien hizo el cambio.
    try {
      this.gateway.emitirOcupacion(aOcupacionActualizada(evento));
    } catch (error) {
      this.logger.error(
        `No se pudo notificar el cambio de la estadía ${evento.estadia.id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
