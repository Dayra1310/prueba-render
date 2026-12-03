import { EstadoEstadia } from '../../estadia/enums/estado-estadia.enum';
import {
  AccionEstadia,
  HabitacionResumen,
} from '../../estadia/eventos/estadia-cambiada.evento';

/**
 * Contenido del evento `ocupacion.actualizada` que recibe el cliente.
 * No incluye datos personales del huésped: solo información de ocupación.
 */
export interface OcupacionActualizada {
  accion: AccionEstadia;
  estadia: {
    id: number;
    estado: EstadoEstadia;
    fecha_entrada: string;
    fecha_salida: string;
  };
  habitacion: HabitacionResumen;
  /** Habitación que quedó libre si la estadía se cambió de habitación. */
  habitacion_anterior: HabitacionResumen | null;
  realizado_por: {
    id: number;
    usuario: string;
  };
  /** Momento de la operación, en formato ISO 8601. */
  fecha: string;
}
