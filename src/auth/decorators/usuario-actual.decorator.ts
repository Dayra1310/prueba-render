import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';
import { UsuarioAutenticado } from '../interfaces/usuario-autenticado.interface';

/** Inyecta en el controlador el usuario autenticado de la petición. */
export const UsuarioActual = createParamDecorator(
  (_dato: unknown, contexto: ExecutionContext): UsuarioAutenticado => {
    const peticion = contexto
      .switchToHttp()
      .getRequest<Request & { usuario: UsuarioAutenticado }>();
    return peticion.usuario;
  },
);
