import { SetMetadata } from '@nestjs/common';
import { Rol } from '../../usuario/enums/rol.enum';

export const ROLES = 'roles';

/** Restringe una ruta o controlador a los roles indicados. Sin @Roles basta con estar autenticado. */
export const Roles = (...roles: Rol[]) => SetMetadata(ROLES, roles);
