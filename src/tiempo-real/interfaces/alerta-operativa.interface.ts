import { HabitacionResumen } from '../../estadia/eventos/estadia-cambiada.evento';

export enum TipoAlerta {
  /** Se registró un check-out; el monto es el total facturado. */
  CHECKOUT = 'CHECKOUT',
  /** Se canceló una estadía. */
  CANCELACION = 'CANCELACION',
  /** Se registró un consumo que supera el umbral configurado. */
  CONSUMO_ALTO = 'CONSUMO_ALTO',
}

/**
 * Contenido del evento `alerta.operativa`, que solo recibe la sala
 * `rol:ADMIN`. No incluye datos personales del huésped.
 */
export interface AlertaOperativa {
  tipo: TipoAlerta;
  estadia_id: number;
  habitacion: HabitacionResumen;
  /** Total facturado (check-out) o valor del consumo; null si no aplica. */
  monto: number | null;
  /** Umbral vigente cuando la alerta es de consumo alto; null en las demás. */
  umbral: number | null;
  /** Descripción breve y legible de lo que ocurrió. */
  detalle: string;
  realizado_por: {
    id: number;
    usuario: string;
  };
  /** Momento de la operación, en formato ISO 8601. */
  fecha: string;
}
