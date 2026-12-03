import { EstadoEstadia } from '../enums/estado-estadia.enum';
import { UsuarioAutenticado } from '../../auth/interfaces/usuario-autenticado.interface';

/** Nombre del evento de dominio que se publica cuando cambia una estadía. */
export const EVENTO_ESTADIA_CAMBIADA = 'estadia.cambiada';

/** Operación que originó el cambio. */
export enum AccionEstadia {
  CREADA = 'CREADA',
  MODIFICADA = 'MODIFICADA',
  CANCELADA = 'CANCELADA',
  CHECKOUT = 'CHECKOUT',
  ELIMINADA = 'ELIMINADA',
}

export interface HabitacionResumen {
  id: number;
  numero: string;
}

/**
 * Evento de dominio de las estadías. EstadiaService lo publica solo después
 * de confirmar la operación en la base de datos; los módulos interesados
 * (tiempo real, notificaciones) lo escuchan sin que EstadiaService los conozca.
 */
export class EstadiaCambiadaEvento {
  constructor(
    readonly accion: AccionEstadia,
    readonly estadia: {
      id: number;
      huespedId: number;
      estado: EstadoEstadia;
      fechaEntrada: string;
      fechaSalida: string;
    },
    readonly habitacion: HabitacionResumen,
    /** Habitación que quedó libre cuando la estadía cambió de habitación. */
    readonly habitacionAnterior: HabitacionResumen | null,
    readonly realizadoPor: UsuarioAutenticado,
    readonly ocurridoEn: Date = new Date(),
  ) {}
}
