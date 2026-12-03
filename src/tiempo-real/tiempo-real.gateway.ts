import { Logger, UsePipes } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { Namespace } from 'socket.io';
import { AutenticadorSocket } from './autenticador-socket';
import { UnirseSalaDto } from './dto/unirse-sala.dto';
import { AlertaOperativa } from './interfaces/alerta-operativa.interface';
import { OcupacionActualizada } from './interfaces/ocupacion-actualizada.interface';
import type { SocketAutenticado } from './interfaces/socket-autenticado.interface';
import { UsuarioAutenticado } from '../auth/interfaces/usuario-autenticado.interface';
import { Rol } from '../usuario/enums/rol.enum';
import { MotivoCambioAcceso } from '../usuario/eventos/usuario-acceso-cambiado.evento';
import { crearPipeValidacionWs } from '../common/validacion/validacion';
import {
  EVENTO_ALERTA_OPERATIVA,
  EVENTO_OCUPACION_ACTUALIZADA,
  EVENTO_SESION_CERRADA,
  MENSAJE_SALA_NO_PERMITIDA,
  MENSAJE_UNIRSE_SALA,
  NAMESPACE_TIEMPO_REAL,
  SALA_PERSONAL,
  salaDeRol,
  salaDeUsuario,
} from './tiempo-real.constantes';

/**
 * Canal WebSocket `/tiempo-real`. Solo admite personal autenticado (el
 * handshake lo valida AutenticadorSocket). Al conectarse, el servidor ubica a
 * cada usuario en la sala del personal, en la de su rol y en una individual;
 * el cliente no elige sus salas. Los orígenes permitidos los define
 * AdaptadorSocketIo.
 *
 * - RF-01: difunde los cambios de ocupación a todo el personal.
 * - RF-02: envía las alertas operativas solo a la sala `rol:ADMIN`.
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
    const { id, usuario, rol } = socket.data.usuario;

    // La sala del rol sale del rol guardado en la base de datos (lo cargó
    // AuthService.validarToken), no de lo que diga el cliente.
    await socket.join([SALA_PERSONAL, salaDeRol(rol), salaDeUsuario(id)]);

    this.logger.log(`Conectado: ${usuario} (${rol}) · socket ${socket.id}`);
  }

  handleDisconnect(socket: SocketAutenticado): void {
    this.logger.log(
      `Desconectado: ${socket.data.usuario?.usuario ?? 'sin autenticar'} · socket ${socket.id}`,
    );
  }

  /**
   * Mensaje `sala.unirse`. Solo se aceptan la sala del personal y la del
   * propio rol (a las que el usuario ya pertenece); cualquier otra se rechaza
   * con «No tienes permiso para esta sala». El cliente recibe el rechazo en el
   * evento `exception`.
   */
  @UsePipes(crearPipeValidacionWs())
  @SubscribeMessage(MENSAJE_UNIRSE_SALA)
  async unirseASala(
    @ConnectedSocket() socket: SocketAutenticado,
    @MessageBody() unirseSalaDto: UnirseSalaDto,
  ): Promise<{ sala: string; unido: true }> {
    const { sala } = unirseSalaDto;

    if (!this.salasPermitidas(socket.data.usuario).includes(sala)) {
      this.logger.warn(
        `${socket.data.usuario.usuario} (${socket.data.usuario.rol}) intentó unirse a ${sala}`,
      );
      throw new WsException(MENSAJE_SALA_NO_PERMITIDA);
    }

    await socket.join(sala);
    return { sala, unido: true };
  }

  /** Envía un cambio de ocupación a todo el personal conectado (RF-01). */
  emitirOcupacion(ocupacion: OcupacionActualizada): void {
    this.servidor
      .to(SALA_PERSONAL)
      .emit(EVENTO_OCUPACION_ACTUALIZADA, ocupacion);
  }

  /** Envía una alerta operativa solo a los administradores (RF-02). */
  emitirAlerta(alerta: AlertaOperativa): void {
    this.servidor
      .to(salaDeRol(Rol.ADMIN))
      .emit(EVENTO_ALERTA_OPERATIVA, alerta);
  }

  /**
   * Cierra todas las conexiones de un usuario (cuenta desactivada o rol
   * cambiado). Antes de cortar, le avisa el motivo con `sesion.cerrada`.
   */
  desconectarUsuario(usuarioId: number, motivo: MotivoCambioAcceso): void {
    const sala = salaDeUsuario(usuarioId);

    this.servidor.to(sala).emit(EVENTO_SESION_CERRADA, { motivo });
    this.servidor.in(sala).disconnectSockets(true);

    this.logger.log(`Conexiones del usuario ${usuarioId} cerradas: ${motivo}`);
  }

  private salasPermitidas(usuario: UsuarioAutenticado): string[] {
    return [SALA_PERSONAL, salaDeRol(usuario.rol)];
  }
}
