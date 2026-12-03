import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from '../../../src/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../../src/auth/guards/roles.guard';
import { ES_PUBLICO } from '../../../src/auth/decorators/publico.decorator';
import { ROLES } from '../../../src/auth/decorators/roles.decorator';
import { Rol } from '../../../src/usuario/enums/rol.enum';
import { AuthService } from '../../../src/auth/auth.service';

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
  const authService = { validarToken: jest.fn() };

  const crearGuard = (reflector: Reflector) =>
    new JwtAuthGuard(reflector, authService as unknown as AuthService);

  beforeEach(() => jest.clearAllMocks());

  it('deja pasar las rutas públicas sin validar token', async () => {
    const { contexto, reflector } = crearContexto(
      { headers: {} },
      { [ES_PUBLICO]: true },
    );

    await expect(crearGuard(reflector).canActivate(contexto)).resolves.toBe(
      true,
    );
    expect(authService.validarToken).not.toHaveBeenCalled();
  });

  it('extrae el token Bearer y adjunta el usuario validado', async () => {
    const usuario = { id: 2, usuario: 'recepcion', rol: Rol.RECEPCIONISTA };
    authService.validarToken.mockResolvedValue(usuario);
    const peticion: Record<string, unknown> = {
      headers: { authorization: 'Bearer abc.def.ghi' },
    };
    const { contexto, reflector } = crearContexto(peticion);

    await expect(crearGuard(reflector).canActivate(contexto)).resolves.toBe(
      true,
    );
    expect(authService.validarToken).toHaveBeenCalledWith('abc.def.ghi');
    expect(peticion.usuario).toEqual(usuario);
  });

  it('sin cabecera Bearer delega con token indefinido y propaga el 401', async () => {
    authService.validarToken.mockRejectedValue(
      new UnauthorizedException('Debes iniciar sesión para continuar'),
    );
    const { contexto, reflector } = crearContexto({
      headers: { authorization: 'Basic xyz' },
    });

    await expect(crearGuard(reflector).canActivate(contexto)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(authService.validarToken).toHaveBeenCalledWith(undefined);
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
