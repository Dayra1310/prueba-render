import { Rol } from '../../usuario/enums/rol.enum';

/** Datos del usuario que hizo la petición, cargados por JwtAuthGuard. */
export interface UsuarioAutenticado {
  id: number;
  usuario: string;
  rol: Rol;
}

/** Contenido firmado dentro del token JWT. */
export interface PayloadJwt {
  sub: number;
  usuario: string;
  rol: Rol;
}
