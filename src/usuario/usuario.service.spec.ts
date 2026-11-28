import { ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { UsuarioService } from './usuario.service';
import { Usuario } from './entities/usuario.entity';
import { Rol } from './enums/rol.enum';

describe('UsuarioService', () => {
  let service: UsuarioService;
  let variables: Record<string, unknown>;

  const repositorioUsuario = {
    count: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn((datos) => datos),
    save: jest.fn(async (datos) => ({ id: 3, ...datos })),
    update: jest.fn(),
  };

  const configService = {
    get: jest.fn((clave: string, porDefecto?: unknown) =>
      clave in variables ? variables[clave] : porDefecto,
    ),
  };

  const admin = { id: 1, usuario: 'admin', rol: Rol.ADMIN };

  beforeEach(async () => {
    jest.clearAllMocks();
    variables = { BCRYPT_SALT_ROUNDS: 8 };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsuarioService,
        { provide: getRepositoryToken(Usuario), useValue: repositorioUsuario },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get<UsuarioService>(UsuarioService);
  });

  describe('administrador inicial', () => {
    it('lo crea con rol ADMIN y la contraseña hasheada si no hay usuarios', async () => {
      variables = {
        ...variables,
        ADMIN_USUARIO: 'admin',
        ADMIN_CORREO: 'admin@bluehorizon.com',
        ADMIN_PASSWORD: 'Admin12345',
      };
      repositorioUsuario.count.mockResolvedValue(0);

      await service.onApplicationBootstrap();

      const creado = repositorioUsuario.create.mock.calls[0][0];
      expect(creado).toMatchObject({ usuario: 'admin', rol: Rol.ADMIN });
      expect(creado.password).not.toBe('Admin12345');
      await expect(
        bcrypt.compare('Admin12345', creado.password as string),
      ).resolves.toBe(true);
    });

    it('no hace nada si ya existen usuarios', async () => {
      variables = {
        ...variables,
        ADMIN_USUARIO: 'admin',
        ADMIN_CORREO: 'admin@bluehorizon.com',
        ADMIN_PASSWORD: 'Admin12345',
      };
      repositorioUsuario.count.mockResolvedValue(4);

      await service.onApplicationBootstrap();

      expect(repositorioUsuario.save).not.toHaveBeenCalled();
    });

    it('no hace nada si las variables ADMIN_* no están definidas', async () => {
      await service.onApplicationBootstrap();

      expect(repositorioUsuario.count).not.toHaveBeenCalled();
    });
  });

  it('crea usuarios con rol RECEPCIONISTA por defecto y sin exponer el hash', async () => {
    repositorioUsuario.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 3, usuario: 'recepcion' });

    const usuario = await service.crear({
      nombre: 'Recepción',
      usuario: 'recepcion',
      correo: 'recepcion@bluehorizon.com',
      password: 'Clave12345',
    });

    const creado = repositorioUsuario.create.mock.calls[0][0];
    expect(creado.rol).toBe(Rol.RECEPCIONISTA);
    expect(creado.password).not.toBe('Clave12345');
    expect(usuario).not.toHaveProperty('password');
  });

  it('no permite nombres de usuario repetidos', async () => {
    repositorioUsuario.findOne.mockResolvedValue({ id: 9, usuario: 'admin' });

    await expect(
      service.crear({
        nombre: 'Otro',
        usuario: 'admin',
        correo: 'otro@bluehorizon.com',
        password: 'Clave12345',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('un administrador no puede desactivarse ni quitarse el rol', async () => {
    repositorioUsuario.findOne.mockResolvedValue({ ...admin, activo: true });

    await expect(service.desactivar(1, admin)).rejects.toThrow(
      'No puedes desactivar tu propia cuenta',
    );
    await expect(
      service.actualizar(1, { rol: Rol.RECEPCIONISTA }, admin),
    ).rejects.toThrow('No puedes quitarte el rol ADMIN');
  });
});
