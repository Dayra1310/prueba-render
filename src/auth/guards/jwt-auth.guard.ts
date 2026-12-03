import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { ES_PUBLICO } from '../decorators/publico.decorator';
import { UsuarioAutenticado } from '../interfaces/usuario-autenticado.interface';
import { AuthService } from '../auth.service';

/**
 * Guard global: toda ruta exige `Authorization: Bearer <token>` salvo las
 * marcadas con @Publico(). La validación del token y del usuario activo vive
 * en AuthService.validarToken, que también usa el canal WebSocket.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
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

    peticion.usuario = await this.authService.validarToken(
      this.extraerToken(peticion),
    );

    return true;
  }

  private extraerToken(peticion: Request): string | undefined {
    const [tipo, token] = peticion.headers.authorization?.split(' ') ?? [];
    return tipo === 'Bearer' ? token : undefined;
  }
}
