import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { UsuarioService } from '../usuario/usuario.service';
import { Rol } from '../usuario/enums/rol.enum';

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
});
