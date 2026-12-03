import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AutenticadorSocket } from './autenticador-socket';
import { OcupacionListener } from './ocupacion.listener';
import { TiempoRealGateway } from './tiempo-real.gateway';

/**
 * Comunicación en tiempo real (RF-01): canal WebSocket `/tiempo-real`
 * autenticado y difusión de los cambios de ocupación.
 */
@Module({
  imports: [AuthModule],
  providers: [TiempoRealGateway, AutenticadorSocket, OcupacionListener],
  exports: [TiempoRealGateway],
})
export class TiempoRealModule {}
