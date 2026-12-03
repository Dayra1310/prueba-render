import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from '../../../src/auth/auth.service';
import { UsuarioService } from '../../../src/usuario/usuario.service';
import { Rol } from '../../../src/usuario/enums/rol.enum';

describe('AuthService', () => {
  let service: AuthService;

  const usuarioGuardado = {
    id: 1,
    nombre: 'Administrador',
    usuario: 'admin',
    correo: 'admin@bluehorizon.com',
    password: 'hash',
    rol: Rol.ADMIN,
    activo: true,
  };

  const usuarioService = {
    buscarParaLogin: jest.fn(),
    compararPassword: jest.fn(),
    obtenerConPassword: jest.fn(),
    cambiarPassword: jest.fn(),
    obtenerPorId: jest.fn(),
  };

  const jwtService = {
    signAsync: jest.fn(async () => 'token-firmado'),
    verifyAsync: jest.fn(),
  };

  const configService = {
    get: jest.fn((_clave: string, porDefecto?: unknown) => porDefecto),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsuarioService, useValue: usuarioService },
        { provide: JwtService, useValue: jwtService },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  describe('login', () => {
    it('devuelve el token y los datos públicos del usuario', async () => {
      usuarioService.buscarParaLogin.mockResolvedValue(usuarioGuardado);
      usuarioService.compararPassword.mockResolvedValue(true);

      const respuesta = await service.login({
        usuario: 'admin',
        password: 'Admin12345',
      });

      expect(jwtService.signAsync).toHaveBeenCalledWith({
        sub: 1,
        usuario: 'admin',
        rol: Rol.ADMIN,
      });
      expect(respuesta).toMatchObject({
        access_token: 'token-firmado',
        token_type: 'Bearer',
        expira_en: '8h',
        usuario: { id: 1, usuario: 'admin', rol: Rol.ADMIN },
      });
      expect(respuesta.usuario).not.toHaveProperty('password');
    });

    it('rechaza una contraseña incorrecta', async () => {
      usuarioService.buscarParaLogin.mockResolvedValue(usuarioGuardado);
      usuarioService.compararPassword.mockResolvedValue(false);

      await expect(
        service.login({ usuario: 'admin', password: 'otra' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rechaza un usuario inexistente con el mismo mensaje', async () => {
      usuarioService.buscarParaLogin.mockResolvedValue(null);

      await expect(
        service.login({ usuario: 'nadie', password: 'x' }),
      ).rejects.toThrow('Usuario o contraseña incorrectos');
    });

    it('rechaza un usuario inactivo', async () => {
      usuarioService.buscarParaLogin.mockResolvedValue({
        ...usuarioGuardado,
        activo: false,
      });
      usuarioService.compararPassword.mockResolvedValue(true);

      await expect(
        service.login({ usuario: 'admin', password: 'Admin12345' }),
      ).rejects.toThrow('El usuario está inactivo');
    });
  });

  describe('cambiarPassword', () => {
    const actual = { id: 1, usuario: 'admin', rol: Rol.ADMIN };

    it('rechaza si la contraseña actual no coincide', async () => {
      usuarioService.obtenerConPassword.mockResolvedValue(usuarioGuardado);
      usuarioService.compararPassword.mockResolvedValue(false);

      await expect(
        service.cambiarPassword(actual, {
          password_actual: 'mala',
          password_nueva: 'Nueva12345',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(usuarioService.cambiarPassword).not.toHaveBeenCalled();
    });

    it('guarda la contraseña nueva', async () => {
      usuarioService.obtenerConPassword.mockResolvedValue(usuarioGuardado);
      usuarioService.compararPassword.mockResolvedValue(true);

      await service.cambiarPassword(actual, {
        password_actual: 'Admin12345',
        password_nueva: 'Nueva12345',
      });

      expect(usuarioService.cambiarPassword).toHaveBeenCalledWith(
        1,
        'Nueva12345',
      );
    });
  });

  describe('validarToken', () => {
    it('rechaza la ausencia de token', async () => {
      await expect(service.validarToken(undefined)).rejects.toThrow(
        'Debes iniciar sesión para continuar',
      );
    });

    it('rechaza un token inválido o expirado', async () => {
      jwtService.verifyAsync.mockRejectedValue(new Error('jwt expired'));

      await expect(service.validarToken('viejo')).rejects.toThrow(
        'El token es inválido o expiró',
      );
    });

    it('rechaza el token de un usuario desactivado o inexistente', async () => {
      jwtService.verifyAsync.mockResolvedValue({ sub: 1 });
      usuarioService.obtenerPorId.mockResolvedValue({
        ...usuarioGuardado,
        activo: false,
      });
      await expect(service.validarToken('valido')).rejects.toThrow(
        UnauthorizedException,
      );

      usuarioService.obtenerPorId.mockRejectedValue(new Error('no existe'));
      await expect(service.validarToken('valido')).rejects.toThrow(
        'El usuario no existe o está inactivo',
      );
    });

    it('devuelve el usuario con el rol vigente en la base de datos', async () => {
      jwtService.verifyAsync.mockResolvedValue({ sub: 1, rol: Rol.ADMIN });
      usuarioService.obtenerPorId.mockResolvedValue({
        ...usuarioGuardado,
        rol: Rol.RECEPCIONISTA,
      });

      await expect(service.validarToken('valido')).resolves.toEqual({
        id: 1,
        usuario: 'admin',
        rol: Rol.RECEPCIONISTA,
      });
    });
  });
});
