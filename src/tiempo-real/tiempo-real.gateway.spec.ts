import { Namespace } from 'socket.io';
import { TiempoRealGateway } from './tiempo-real.gateway';
import { AutenticadorSocket } from './autenticador-socket';
import { SocketAutenticado } from './interfaces/socket-autenticado.interface';
import { OcupacionActualizada } from './interfaces/ocupacion-actualizada.interface';
import { Rol } from '../usuario/enums/rol.enum';

describe('TiempoRealGateway', () => {
  const middleware = jest.fn();
  const autenticador = { middleware: jest.fn(() => middleware) };
  const gateway = new TiempoRealGateway(
    autenticador as unknown as AutenticadorSocket,
  );

  const emit = jest.fn();
  const servidor = {
    use: jest.fn(),
    to: jest.fn(() => ({ emit })),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (gateway as unknown as { servidor: unknown }).servidor = servidor;
  });

  it('registra el autenticador como middleware del handshake', () => {
    gateway.afterInit(servidor as unknown as Namespace);

    expect(servidor.use).toHaveBeenCalledWith(middleware);
  });

  it('une al usuario conectado a la sala del personal', async () => {
    const socket = {
      id: 's1',
      join: jest.fn(),
      data: { usuario: { id: 1, usuario: 'admin', rol: Rol.ADMIN } },
    };

    await gateway.handleConnection(socket as unknown as SocketAutenticado);

    expect(socket.join).toHaveBeenCalledWith('personal');
  });

  it('emite la ocupación a la sala del personal', () => {
    const ocupacion = { accion: 'CREADA' } as OcupacionActualizada;

    gateway.emitirOcupacion(ocupacion);

    expect(servidor.to).toHaveBeenCalledWith('personal');
    expect(emit).toHaveBeenCalledWith('ocupacion.actualizada', ocupacion);
  });
});
