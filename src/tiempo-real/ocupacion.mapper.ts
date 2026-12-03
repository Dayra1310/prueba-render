import { EstadiaCambiadaEvento } from '../estadia/eventos/estadia-cambiada.evento';
import { OcupacionActualizada } from './interfaces/ocupacion-actualizada.interface';

/**
 * Convierte el evento de dominio de una estadía en el mensaje público que se
 * envía por WebSocket. Aquí se decide qué datos salen: el id del huésped y el
 * rol del usuario que hizo la operación se quedan en el servidor.
 */
export function aOcupacionActualizada(
  evento: EstadiaCambiadaEvento,
): OcupacionActualizada {
  return {
    accion: evento.accion,
    estadia: {
      id: evento.estadia.id,
      estado: evento.estadia.estado,
      fecha_entrada: evento.estadia.fechaEntrada,
      fecha_salida: evento.estadia.fechaSalida,
    },
    habitacion: { ...evento.habitacion },
    habitacion_anterior: evento.habitacionAnterior
      ? { ...evento.habitacionAnterior }
      : null,
    realizado_por: {
      id: evento.realizadoPor.id,
      usuario: evento.realizadoPor.usuario,
    },
    fecha: evento.ocurridoEn.toISOString(),
  };
}
