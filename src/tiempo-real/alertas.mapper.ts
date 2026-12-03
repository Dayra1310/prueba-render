import { EstadiaCambiadaEvento } from '../estadia/eventos/estadia-cambiada.evento';
import { ConsumoRegistradoEvento } from '../consumo/eventos/consumo-registrado.evento';
import { CuentaHuesped } from '../consumo/consumo.service';
import { UsuarioAutenticado } from '../auth/interfaces/usuario-autenticado.interface';
import {
  AlertaOperativa,
  TipoAlerta,
} from './interfaces/alerta-operativa.interface';

const pesos = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

const plural = (n: number, singular: string, varios: string) =>
  `${n} ${n === 1 ? singular : varios}`;

const autor = (usuario: UsuarioAutenticado) => ({
  id: usuario.id,
  usuario: usuario.usuario,
});

/** Alerta de check-out con el total facturado de la cuenta final. */
export function alertaDeCheckout(
  evento: EstadiaCambiadaEvento,
  cuenta: CuentaHuesped,
): AlertaOperativa {
  return {
    tipo: TipoAlerta.CHECKOUT,
    estadia_id: evento.estadia.id,
    habitacion: { ...evento.habitacion },
    monto: cuenta.total_acumulado,
    umbral: null,
    detalle:
      `Check-out de la habitación ${evento.habitacion.numero}: ` +
      `${plural(cuenta.noches, 'noche', 'noches')}, ` +
      `${plural(cuenta.consumos.length, 'consumo', 'consumos')}, ` +
      `total facturado ${pesos.format(cuenta.total_acumulado)}`,
    realizado_por: autor(evento.realizadoPor),
    fecha: evento.ocurridoEn.toISOString(),
  };
}

/** Alerta de cancelación de una estadía. */
export function alertaDeCancelacion(
  evento: EstadiaCambiadaEvento,
): AlertaOperativa {
  return {
    tipo: TipoAlerta.CANCELACION,
    estadia_id: evento.estadia.id,
    habitacion: { ...evento.habitacion },
    monto: null,
    umbral: null,
    detalle:
      `Estadía ${evento.estadia.id} cancelada en la habitación ` +
      `${evento.habitacion.numero} (del ${evento.estadia.fechaEntrada} ` +
      `al ${evento.estadia.fechaSalida})`,
    realizado_por: autor(evento.realizadoPor),
    fecha: evento.ocurridoEn.toISOString(),
  };
}

/** Alerta de un consumo cuyo total supera el umbral configurado. */
export function alertaDeConsumoAlto(
  evento: ConsumoRegistradoEvento,
  umbral: number,
): AlertaOperativa {
  const { consumo } = evento;

  return {
    tipo: TipoAlerta.CONSUMO_ALTO,
    estadia_id: evento.estadiaId,
    habitacion: { ...evento.habitacion },
    monto: consumo.total,
    umbral,
    detalle:
      `Consumo de ${pesos.format(consumo.total)} en la habitación ` +
      `${evento.habitacion.numero}: ${consumo.descripcion} ` +
      `(${consumo.cantidad} × ${pesos.format(consumo.precio)}), ` +
      `supera el umbral de ${pesos.format(umbral)}`,
    realizado_por: autor(evento.realizadoPor),
    fecha: evento.ocurridoEn.toISOString(),
  };
}
