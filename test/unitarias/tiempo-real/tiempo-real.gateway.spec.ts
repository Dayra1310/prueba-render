import { WsException } from '@nestjs/websockets';
import { Namespace } from 'socket.io';
import { TiempoRealGateway } from '../../../src/tiempo-real/tiempo-real.gateway';
import { AutenticadorSocket } from '../../../src/tiempo-real/autenticador-socket';
import { SocketAutenticado } from '../../../src/tiempo-real/interfaces/socket-autenticado.interface';
import { OcupacionActualizada } from '../../../src/tiempo-real/interfaces/ocupacion-actualizada.interface';
import {
  AlertaOperativa,
  TipoAlerta,
} from '../../../src/tiempo-real/interfaces/alerta-operativa.interface';
import { Rol } from '../../../src/usuario/enums/rol.enum';
import { MotivoCambioAcceso } from '../../../src/usuario/eventos/usuario-acceso-cambiado.evento';

describe('TiempoRealGateway', () => {
  const middleware = jest.fn();
  const autenticador = { middleware: jest.fn(() => middleware) };
  const gateway = new TiempoRealGateway(
    autenticador as unknown as AutenticadorSocket,
  );

  const emit = jest.fn();
  const disconnectSockets = jest.fn();
  const servidor = {
    use: jest.fn(),
    to: jest.fn(() => ({ emit })),
    in: jest.fn(() => ({ disconnectSockets })),
  };

  const crearSocket = (rol: Rol, id = 1) =>
    ({
      id: 's1',
      join: jest.fn(),
      data: { usuario: { id, usuario: 'usuario', rol } },
    }) as unknown as SocketAutenticado & { join: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();
    (gateway as unknown as { servidor: unknown }).servidor = servidor;
  });

  it('registra el autenticador como middleware del handshake', () => {
    gateway.afterInit(servidor as unknown as Namespace);

    expect(servidor.use).toHaveBeenCalledWith(middleware);
  });

  it('ubica al usuario en la sala del personal, la de su rol y la suya', async () => {
    const socket = crearSocket(Rol.ADMIN, 1);

    await gateway.handleConnection(socket);

    expect(socket.join).toHaveBeenCalledWith([
      'personal',
      'rol:ADMIN',
      'usuario:1',
    ]);
  });

  it('emite la ocupación a la sala del personal (RF-01)', () => {
    const ocupacion = { accion: 'CREADA' } as OcupacionActualizada;

    gateway.emitirOcupacion(ocupacion);

    expect(servidor.to).toHaveBeenCalledWith('personal');
    expect(emit).toHaveBeenCalledWith('ocupacion.actualizada', ocupacion);
  });

  it('emite las alertas solo a la sala rol:ADMIN (RF-02)', () => {
    const alerta = { tipo: TipoAlerta.CHECKOUT } as AlertaOperativa;

    gateway.emitirAlerta(alerta);

    expect(servidor.to).toHaveBeenCalledWith('rol:ADMIN');
    expect(servidor.to).not.toHaveBeenCalledWith('personal');
    expect(emit).toHaveBeenCalledWith('alerta.operativa', alerta);
  });

  describe('sala.unirse', () => {
    it('acepta la sala del propio rol', async () => {
      const socket = crearSocket(Rol.ADMIN);

      await expect(
        gateway.unirseASala(socket, { sala: 'rol:ADMIN' }),
      ).resolves.toEqual({ sala: 'rol:ADMIN', unido: true });
      expect(socket.join).toHaveBeenCalledWith('rol:ADMIN');
    });

    it('rechaza que un recepcionista se una a la sala rol:ADMIN', async () => {
      const socket = crearSocket(Rol.RECEPCIONISTA);

      await expect(
        gateway.unirseASala(socket, { sala: 'rol:ADMIN' }),
      ).rejects.toThrow(new WsException('No tienes permiso para esta sala'));
      expect(socket.join).not.toHaveBeenCalled();
    });

    it('rechaza las salas individuales de otros usuarios', async () => {
      const socket = crearSocket(Rol.ADMIN, 1);

      await expect(
        gateway.unirseASala(socket, { sala: 'usuario:2' }),
      ).rejects.toThrow(WsException);
    });
  });

  it('avisa el motivo y cierra todas las conexiones de un usuario', () => {
    gateway.desconectarUsuario(4, MotivoCambioAcceso.DESACTIVADO);

    expect(servidor.to).toHaveBeenCalledWith('usuario:4');
    expect(emit).toHaveBeenCalledWith('sesion.cerrada', {
      motivo: 'DESACTIVADO',
    });
    expect(servidor.in).toHaveBeenCalledWith('usuario:4');
    expect(disconnectSockets).toHaveBeenCalledWith(true);
  });
});
