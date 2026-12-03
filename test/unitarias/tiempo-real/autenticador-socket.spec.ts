import { UnauthorizedException } from '@nestjs/common';
import { ExtendedError } from 'socket.io';
import { AutenticadorSocket } from '../../../src/tiempo-real/autenticador-socket';
import { AuthService } from '../../../src/auth/auth.service';
import { SocketAutenticado } from '../../../src/tiempo-real/interfaces/socket-autenticado.interface';
import { Rol } from '../../../src/usuario/enums/rol.enum';

const crearSocket = (
  auth: Record<string, unknown> = {},
  headers: Record<string, string> = {},
) =>
  ({
    handshake: { auth, headers },
    data: {},
  }) as unknown as SocketAutenticado;

describe('AutenticadorSocket', () => {
  const authService = { validarToken: jest.fn() };
  const autenticador = new AutenticadorSocket(
    authService as unknown as AuthService,
  );

  /** Ejecuta el middleware y devuelve el error con el que llamó a next(). */
  const ejecutar = (socket: SocketAutenticado) =>
    new Promise<ExtendedError | undefined>((resolver) =>
      autenticador.middleware()(socket, resolver),
    );

  beforeEach(() => jest.clearAllMocks());

  describe('extraerToken', () => {
    it('lee el token de auth.token, con o sin el prefijo Bearer', () => {
      expect(autenticador.extraerToken(crearSocket({ token: 'abc' }))).toBe(
        'abc',
      );
      expect(
        autenticador.extraerToken(crearSocket({ token: 'Bearer abc' })),
      ).toBe('abc');
    });

    it('acepta la cabecera Authorization como alternativa', () => {
      expect(
        autenticador.extraerToken(
          crearSocket({}, { authorization: 'Bearer xyz' }),
        ),
      ).toBe('xyz');
    });

    it('devuelve undefined si no hay token', () => {
      expect(autenticador.extraerToken(crearSocket())).toBeUndefined();
      expect(
        autenticador.extraerToken(crearSocket({ token: '   ' })),
      ).toBeUndefined();
    });
  });

  describe('middleware', () => {
    it('acepta la conexión y guarda el usuario en el socket', async () => {
      const usuario = { id: 3, usuario: 'recepcion', rol: Rol.RECEPCIONISTA };
      authService.validarToken.mockResolvedValue(usuario);
      const socket = crearSocket({ token: 'valido' });

      await expect(ejecutar(socket)).resolves.toBeUndefined();
      expect(authService.validarToken).toHaveBeenCalledWith('valido');
      expect(socket.data.usuario).toEqual(usuario);
    });

    it('rechaza con «No autorizado» e informa el motivo', async () => {
      authService.validarToken.mockRejectedValue(
        new UnauthorizedException('El token es inválido o expiró'),
      );
      const socket = crearSocket({ token: 'vencido' });

      const error = await ejecutar(socket);

      expect(error?.message).toBe('No autorizado');
      expect(error?.data).toEqual({ motivo: 'El token es inválido o expiró' });
      expect(socket.data.usuario).toBeUndefined();
    });
  });
});
