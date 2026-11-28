import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';
import { ES_PUBLICO } from '../decorators/publico.decorator';
import { ROLES } from '../decorators/roles.decorator';
import { Rol } from '../../usuario/enums/rol.enum';
import { UsuarioService } from '../../usuario/usuario.service';

function crearContexto(
  peticion: Record<string, unknown>,
  metadatos: Record<string, unknown> = {},
): { contexto: ExecutionContext; reflector: Reflector } {
  const reflector = {
    getAllAndOverride: jest.fn((clave: string) => metadatos[clave]),
  } as unknown as Reflector;

  const contexto = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => peticion }),
  } as unknown as ExecutionContext;

  return { contexto, reflector };
}

describe('JwtAuthGuard', () => {
  const jwtService = { verifyAsync: jest.fn() };
  const usuarioService = { obtenerPorId: jest.fn() };

  const crearGuard = (reflector: Reflector) =>
    new JwtAuthGuard(
      reflector,
      jwtService as unknown as JwtService,
      usuarioService as unknown as UsuarioService,
    );

  beforeEach(() => jest.clearAllMocks());

  it('deja pasar las rutas públicas sin token', async () => {
    const { contexto, reflector } = crearContexto(
      { headers: {} },
      { [ES_PUBLICO]: true },
    );

    await expect(crearGuard(reflector).canActivate(contexto)).resolves.toBe(
      true,
    );
    expect(jwtService.verifyAsync).not.toHaveBeenCalled();
  });

  it('rechaza peticiones sin token', async () => {
    const { contexto, reflector } = crearContexto({ headers: {} });

    await expect(crearGuard(reflector).canActivate(contexto)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rechaza un token inválido o expirado', async () => {
    jwtService.verifyAsync.mockRejectedValue(new Error('jwt expired'));
    const { contexto, reflector } = crearContexto({
      headers: { authorization: 'Bearer viejo' },
    });

    await expect(crearGuard(reflector).canActivate(contexto)).rejects.toThrow(
      'El token es inválido o expiró',
    );
  });

  it('rechaza el token de un usuario desactivado', async () => {
    jwtService.verifyAsync.mockResolvedValue({ sub: 2 });
    usuarioService.obtenerPorId.mockResolvedValue({ id: 2, activo: false });
    const { contexto, reflector } = crearContexto({
      headers: { authorization: 'Bearer valido' },
    });

    await expect(crearGuard(reflector).canActivate(contexto)).rejects.toThrow(
      'El usuario no existe o está inactivo',
    );
  });

  it('adjunta el usuario con el rol vigente en la base de datos', async () => {
    jwtService.verifyAsync.mockResolvedValue({ sub: 2, rol: Rol.ADMIN });
    usuarioService.obtenerPorId.mockResolvedValue({
      id: 2,
      usuario: 'recepcion',
      rol: Rol.RECEPCIONISTA,
      activo: true,
    });
    const peticion: Record<string, unknown> = {
      headers: { authorization: 'Bearer valido' },
    };
    const { contexto, reflector } = crearContexto(peticion);

    await expect(crearGuard(reflector).canActivate(contexto)).resolves.toBe(
      true,
    );
    expect(peticion.usuario).toEqual({
      id: 2,
      usuario: 'recepcion',
      rol: Rol.RECEPCIONISTA,
    });
  });
});

describe('RolesGuard', () => {
  it('permite cualquier usuario autenticado si la ruta no declara roles', () => {
    const { contexto, reflector } = crearContexto({
      usuario: { rol: Rol.RECEPCIONISTA },
    });

    expect(new RolesGuard(reflector).canActivate(contexto)).toBe(true);
  });

  it('permite el acceso con un rol autorizado', () => {
    const { contexto, reflector } = crearContexto(
      { usuario: { rol: Rol.ADMIN } },
      { [ROLES]: [Rol.ADMIN] },
    );

    expect(new RolesGuard(reflector).canActivate(contexto)).toBe(true);
  });

  it('responde 403 con un rol no autorizado', () => {
    const { contexto, reflector } = crearContexto(
      { usuario: { rol: Rol.RECEPCIONISTA } },
      { [ROLES]: [Rol.ADMIN] },
    );

    expect(() => new RolesGuard(reflector).canActivate(contexto)).toThrow(
      ForbiddenException,
    );
  });
});
