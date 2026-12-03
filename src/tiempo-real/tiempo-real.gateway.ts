import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Namespace } from 'socket.io';
import { AutenticadorSocket } from './autenticador-socket';
import { OcupacionActualizada } from './interfaces/ocupacion-actualizada.interface';
import { SocketAutenticado } from './interfaces/socket-autenticado.interface';
import {
  EVENTO_OCUPACION_ACTUALIZADA,
  NAMESPACE_TIEMPO_REAL,
  SALA_PERSONAL,
} from './tiempo-real.constantes';

/**
 * Canal WebSocket `/tiempo-real`. Solo admite personal autenticado (el
 * handshake lo valida AutenticadorSocket) y difunde los cambios de ocupación
 * a todos los conectados. Los orígenes permitidos los define AdaptadorSocketIo.
 */
@WebSocketGateway({ namespace: NAMESPACE_TIEMPO_REAL })
export class TiempoRealGateway
  implements
    OnGatewayInit<Namespace>,
    OnGatewayConnection<SocketAutenticado>,
    OnGatewayDisconnect<SocketAutenticado>
{
  private readonly logger = new Logger(TiempoRealGateway.name);

  @WebSocketServer()
  private readonly servidor!: Namespace;

  constructor(private readonly autenticador: AutenticadorSocket) {}

  afterInit(servidor: Namespace): void {
    servidor.use(this.autenticador.middleware());
  }

  async handleConnection(socket: SocketAutenticado): Promise<void> {
    await socket.join(SALA_PERSONAL);

    const { usuario, rol } = socket.data.usuario;
    this.logger.log(`Conectado: ${usuario} (${rol}) · socket ${socket.id}`);
  }

  handleDisconnect(socket: SocketAutenticado): void {
    this.logger.log(
      `Desconectado: ${socket.data.usuario?.usuario ?? 'sin autenticar'} · socket ${socket.id}`,
    );
  }

  /** Envía un cambio de ocupación a todo el personal conectado. */
  emitirOcupacion(ocupacion: OcupacionActualizada): void {
    this.servidor
      .to(SALA_PERSONAL)
      .emit(EVENTO_OCUPACION_ACTUALIZADA, ocupacion);
  }
}
