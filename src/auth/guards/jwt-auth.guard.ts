import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { ES_PUBLICO } from '../decorators/publico.decorator';
import {
  PayloadJwt,
  UsuarioAutenticado,
} from '../interfaces/usuario-autenticado.interface';
import { UsuarioService } from '../../usuario/usuario.service';

/**
 * Guard global: toda ruta exige `Authorization: Bearer <token>` salvo las
 * marcadas con @Publico(). Además comprueba en la base de datos que el
 * usuario siga existiendo y activo, para que desactivar una cuenta corte su
 * acceso de inmediato aunque su token aún no haya expirado.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly usuarioService: UsuarioService,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const esPublico = this.reflector.getAllAndOverride<boolean>(ES_PUBLICO, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);

    if (esPublico) {
      return true;
    }

    const peticion = contexto
      .switchToHttp()
      .getRequest<Request & { usuario?: UsuarioAutenticado }>();

    const token = this.extraerToken(peticion);

    if (!token) {
      throw new UnauthorizedException('Debes iniciar sesión para continuar');
    }

    let payload: PayloadJwt;
    try {
      payload = await this.jwtService.verifyAsync<PayloadJwt>(token);
    } catch {
      throw new UnauthorizedException('El token es inválido o expiró');
    }

    const usuario = await this.usuarioService
      .obtenerPorId(payload.sub)
      .catch(() => null);

    if (!usuario || !usuario.activo) {
      throw new UnauthorizedException('El usuario no existe o está inactivo');
    }

    // El rol se toma de la base de datos, no del token, por si cambió.
    peticion.usuario = {
      id: usuario.id,
      usuario: usuario.usuario,
      rol: usuario.rol,
    };

    return true;
  }

  private extraerToken(peticion: Request): string | undefined {
    const [tipo, token] = peticion.headers.authorization?.split(' ') ?? [];
    return tipo === 'Bearer' ? token : undefined;
  }
}
