import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import {
  AccionEstadia,
  EVENTO_ESTADIA_CAMBIADA,
  EstadiaCambiadaEvento,
} from '../estadia/eventos/estadia-cambiada.evento';
import {
  ConsumoRegistradoEvento,
  EVENTO_CONSUMO_REGISTRADO,
} from '../consumo/eventos/consumo-registrado.evento';
import { ConsumoService } from '../consumo/consumo.service';
import {
  alertaDeCancelacion,
  alertaDeCheckout,
  alertaDeConsumoAlto,
} from './alertas.mapper';
import { TiempoRealGateway } from './tiempo-real.gateway';

/**
 * Convierte los eventos de dominio en alertas operativas para la sala
 * `rol:ADMIN` (RF-02): check-outs con su total facturado, cancelaciones y
 * consumos que superan el umbral configurado.
 */
@Injectable()
export class AlertasListener {
  private readonly logger = new Logger(AlertasListener.name);

  constructor(
    private readonly gateway: TiempoRealGateway,
    private readonly consumoService: ConsumoService,
    private readonly configService: ConfigService,
  ) {}

  /** Umbral vigente; se lee en cada consumo para respetar la configuración actual. */
  private get umbralConsumo(): number {
    return this.configService.get<number>('ALERTA_CONSUMO_UMBRAL', 200000);
  }

  @OnEvent(EVENTO_ESTADIA_CAMBIADA, { async: true })
  async alCambiarEstadia(evento: EstadiaCambiadaEvento): Promise<void> {
    try {
      if (evento.accion === AccionEstadia.CHECKOUT) {
        // El total facturado sale del mismo cálculo de la cuenta del huésped.
        const cuenta = await this.consumoService.obtenerCuentaPorEstadia(
          evento.estadia.id,
        );
        this.gateway.emitirAlerta(alertaDeCheckout(evento, cuenta));
      } else if (evento.accion === AccionEstadia.CANCELADA) {
        this.gateway.emitirAlerta(alertaDeCancelacion(evento));
      }
    } catch (error) {
      this.registrarFallo(`la estadía ${evento.estadia.id}`, error);
    }
  }

  @OnEvent(EVENTO_CONSUMO_REGISTRADO)
  alRegistrarConsumo(evento: ConsumoRegistradoEvento): void {
    try {
      const umbral = this.umbralConsumo;

      // Un consumo igual o menor al umbral no genera alerta.
      if (evento.consumo.total > umbral) {
        this.gateway.emitirAlerta(alertaDeConsumoAlto(evento, umbral));
      }
    } catch (error) {
      this.registrarFallo(`el consumo ${evento.consumo.id}`, error);
    }
  }

  /** La operación ya quedó confirmada: un fallo al alertar solo se registra. */
  private registrarFallo(origen: string, error: unknown): void {
    this.logger.error(
      `No se pudo enviar la alerta de ${origen}`,
      error instanceof Error ? error.stack : String(error),
    );
  }
}
