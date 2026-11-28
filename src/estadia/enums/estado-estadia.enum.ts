export enum EstadoEstadia {
  /** Reservada o en curso: admite cambios y nuevos consumos. */
  ACTIVA = 'ACTIVA',
  /** Anulada antes de usarse: no ocupa la habitación ni admite consumos. */
  CANCELADA = 'CANCELADA',
  /** El huésped hizo check-out: la estadía y su cuenta quedan cerradas. */
  FINALIZADA = 'FINALIZADA',
}
