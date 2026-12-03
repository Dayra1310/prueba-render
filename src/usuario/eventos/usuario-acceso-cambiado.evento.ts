/** Nombre del evento de dominio que se publica cuando cambia el acceso de un usuario. */
export const EVENTO_USUARIO_ACCESO_CAMBIADO = 'usuario.acceso-cambiado';

export enum MotivoCambioAcceso {
  /** La cuenta se desactivó: el usuario pierde todo acceso. */
  DESACTIVADO = 'DESACTIVADO',
  /** Cambió el rol: sus permisos y salas en tiempo real ya no son válidos. */
  ROL_CAMBIADO = 'ROL_CAMBIADO',
}

/**
 * Evento de dominio de los usuarios. UsuarioService lo publica después de
 * guardar un cambio que invalida las sesiones abiertas del usuario; el canal
 * en tiempo real lo usa para cerrar sus conexiones.
 */
export class UsuarioAccesoCambiadoEvento {
  constructor(
    readonly usuarioId: number,
    readonly motivo: MotivoCambioAcceso,
    readonly ocurridoEn: Date = new Date(),
  ) {}
}
