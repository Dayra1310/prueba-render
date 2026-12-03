import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ConsumoModule } from '../consumo/consumo.module';
import { AlertasListener } from './alertas.listener';
import { AutenticadorSocket } from './autenticador-socket';
import { OcupacionListener } from './ocupacion.listener';
import { SesionesListener } from './sesiones.listener';
import { TiempoRealGateway } from './tiempo-real.gateway';

/**
 * Comunicación en tiempo real: canal WebSocket `/tiempo-real` autenticado.
 * - RF-01: difusión de los cambios de ocupación a todo el personal.
 * - RF-02: alertas operativas para la sala `rol:ADMIN` y cierre de las
 *   conexiones de usuarios desactivados o con rol cambiado.
 */
@Module({
  // ConsumoModule aporta ConsumoService para calcular el total facturado.
  imports: [AuthModule, ConsumoModule],
  providers: [
    TiempoRealGateway,
    AutenticadorSocket,
    OcupacionListener,
    AlertasListener,
    SesionesListener,
  ],
  exports: [TiempoRealGateway],
})
export class TiempoRealModule {}
