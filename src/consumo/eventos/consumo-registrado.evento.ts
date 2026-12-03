import { HabitacionResumen } from '../../estadia/eventos/estadia-cambiada.evento';
import { UsuarioAutenticado } from '../../auth/interfaces/usuario-autenticado.interface';

/** Nombre del evento de dominio que se publica al registrar un consumo. */
export const EVENTO_CONSUMO_REGISTRADO = 'consumo.registrado';

/**
 * Evento de dominio de los consumos. ConsumoService lo publica después de
 * guardar el consumo; los módulos interesados (alertas en tiempo real) lo
 * escuchan sin que ConsumoService los conozca.
 */
export class ConsumoRegistradoEvento {
  constructor(
    readonly consumo: {
      id: number;
      descripcion: string;
      precio: number;
      cantidad: number;
      /** precio × cantidad */
      total: number;
    },
    readonly estadiaId: number,
    readonly habitacion: HabitacionResumen,
    readonly realizadoPor: UsuarioAutenticado,
    readonly ocurridoEn: Date = new Date(),
  ) {}
}
