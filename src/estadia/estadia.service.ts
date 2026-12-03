import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { Estadia } from './entities/estadia.entity';
import { Huesped } from '../huesped/entities/huesped.entity';
import { Habitacion } from '../habitacion/entities/habitacion.entity';
import { Consumo } from '../consumo/entities/consumo.entity';
import { CreateEstadiaDto } from './dto/create-estadia.dto';
import { UpdateEstadiaDto } from './dto/update-estadia.dto';
import { EstadoEstadia } from './enums/estado-estadia.enum';
import {
  aFechaISO,
  estaDentroDelRango,
  sumarDias,
  validarRangoFechas,
} from '../common/utils/fechas.util';
import { ConsumoService, CuentaHuesped } from '../consumo/consumo.service';
import { UsuarioAutenticado } from '../auth/interfaces/usuario-autenticado.interface';
import {
  AccionEstadia,
  EVENTO_ESTADIA_CAMBIADA,
  EstadiaCambiadaEvento,
} from './eventos/estadia-cambiada.evento';

export interface EstadiaConCalculos {
  id: number;
  huesped: Huesped;
  habitacion: Habitacion;
  fecha_entrada: string;
  fecha_salida: string;
  precio_noche_aplicado: number;
  estado: EstadoEstadia;
  fecha_checkout: Date | null;
  noches: number;
  subtotal: number;
}

/**
 * Las transacciones que reservan usan READ COMMITTED. Con el nivel por defecto
 * de MySQL (REPEATABLE READ) la transacción conserva la foto de la base tomada
 * en su primera lectura, así que tras esperar el bloqueo de la habitación no
 * vería la estadía que otra reserva simultánea acaba de confirmar.
 */
const AISLAMIENTO = 'READ COMMITTED';

@Injectable()
export class EstadiaService {
  constructor(
    @InjectRepository(Estadia)
    private readonly repositorioEstadia: Repository<Estadia>,

    @InjectRepository(Consumo)
    private readonly repositorioConsumo: Repository<Consumo>,

    private readonly dataSource: DataSource,

    private readonly consumoService: ConsumoService,

    private readonly eventEmitter: EventEmitter2,
  ) {}

  /**
   * Arma el evento de dominio de una estadía. Se construye antes de eliminarla,
   * porque TypeORM borra el id de la entidad al ejecutar remove().
   */
  private construirEvento(
    accion: AccionEstadia,
    estadia: Estadia,
    actor: UsuarioAutenticado,
    habitacionAnterior: Habitacion | null = null,
  ): EstadiaCambiadaEvento {
    return new EstadiaCambiadaEvento(
      accion,
      {
        id: estadia.id,
        huespedId: estadia.huesped.id,
        estado: estadia.estado,
        fechaEntrada: aFechaISO(estadia.fecha_entrada),
        fechaSalida: aFechaISO(estadia.fecha_salida),
      },
      { id: estadia.habitacion.id, numero: estadia.habitacion.numero },
      habitacionAnterior
        ? { id: habitacionAnterior.id, numero: habitacionAnterior.numero }
        : null,
      actor,
    );
  }

  /**
   * Publica el cambio para los módulos interesados (tiempo real, correos).
   * Se llama siempre después de confirmar la transacción: una operación
   * rechazada o revertida nunca genera eventos.
   */
  private publicar(evento: EstadiaCambiadaEvento): void {
    this.eventEmitter.emit(EVENTO_ESTADIA_CAMBIADA, evento);
  }

  private validarEstadiaActiva(estadia: Estadia): void {
    if (estadia.estado === EstadoEstadia.FINALIZADA) {
      throw new ConflictException(
        `La estadía ${estadia.id} ya hizo check-out y no se puede modificar.`,
      );
    }

    if (estadia.estado === EstadoEstadia.CANCELADA) {
      throw new ConflictException(
        `La estadía ${estadia.id} está cancelada y no se puede modificar.`,
      );
    }
  }

  private async existeSolapamiento(
    manager: EntityManager,
    habitacionId: number,
    fechaEntrada: string,
    fechaSalida: string,
    estadiaIdExcluir?: number,
  ): Promise<boolean> {
    const consulta = manager
      .createQueryBuilder(Estadia, 'estadia')
      .where('estadia.habitacion_id = :habitacionId', {
        habitacionId,
      })
      .andWhere('estadia.fecha_entrada < :fechaSalida', {
        fechaSalida,
      })
      .andWhere('estadia.fecha_salida > :fechaEntrada', {
        fechaEntrada,
      })
      // Una estadía cancelada no ocupa la habitación.
      .andWhere('estadia.estado != :cancelada', {
        cancelada: EstadoEstadia.CANCELADA,
      });

    if (estadiaIdExcluir !== undefined) {
      consulta.andWhere('estadia.id != :estadiaIdExcluir', {
        estadiaIdExcluir,
      });
    }

    const cantidad = await consulta.getCount();

    return cantidad > 0;
  }

  /**
   * Bloquea la fila de la habitación (SELECT ... FOR UPDATE) hasta que termine
   * la transacción. Así dos reservas simultáneas sobre la misma habitación se
   * procesan una después de la otra y la segunda ve la estadía de la primera.
   */
  private async bloquearHabitacion(
    manager: EntityManager,
    habitacionId: number,
  ): Promise<Habitacion> {
    // Se bloquea solo la fila de la habitación (sin joins) para no bloquear
    // también el tipo de habitación y, con él, a las demás habitaciones.
    const bloqueada = await manager.findOne(Habitacion, {
      where: { id: habitacionId },
      lock: { mode: 'pessimistic_write' },
    });

    if (!bloqueada) {
      throw new NotFoundException(
        `No existe la habitación con ID ${habitacionId}`,
      );
    }

    return await manager.findOneOrFail(Habitacion, {
      where: { id: habitacionId },
      relations: { tipo_habitacion: true },
    });
  }

  private async obtenerHuespedOFallar(
    manager: EntityManager,
    huespedId: number,
  ): Promise<Huesped> {
    const huesped = await manager.findOne(Huesped, {
      where: { id: huespedId },
    });

    if (!huesped) {
      throw new NotFoundException(`No existe el huésped con ID ${huespedId}`);
    }

    return huesped;
  }

  private mapearConCalculos(estadia: Estadia): EstadiaConCalculos {
    const noches = validarRangoFechas(
      estadia.fecha_entrada,
      estadia.fecha_salida,
    );

    const subtotal = Number(estadia.precio_noche_aplicado) * noches;

    return {
      id: estadia.id,
      huesped: estadia.huesped,
      habitacion: estadia.habitacion,
      fecha_entrada: aFechaISO(estadia.fecha_entrada),
      fecha_salida: aFechaISO(estadia.fecha_salida),
      precio_noche_aplicado: Number(estadia.precio_noche_aplicado),
      estado: estadia.estado,
      fecha_checkout: estadia.fecha_checkout,
      noches,
      subtotal,
    };
  }

  async crear(
    crearEstadiaDto: CreateEstadiaDto,
    actor: UsuarioAutenticado,
  ): Promise<EstadiaConCalculos> {
    const fechaEntrada = aFechaISO(crearEstadiaDto.fecha_entrada);
    const fechaSalida = aFechaISO(crearEstadiaDto.fecha_salida);

    validarRangoFechas(fechaEntrada, fechaSalida);

    const guardado = await this.dataSource.transaction(
      AISLAMIENTO,
      async (manager) => {
        const habitacion = await this.bloquearHabitacion(
          manager,
          crearEstadiaDto.habitacion_id,
        );

        const huesped = await this.obtenerHuespedOFallar(
          manager,
          crearEstadiaDto.huesped_id,
        );

        const existeConflicto = await this.existeSolapamiento(
          manager,
          habitacion.id,
          fechaEntrada,
          fechaSalida,
        );

        if (existeConflicto) {
          throw new ConflictException(
            `La habitación ${habitacion.numero} ya tiene una estadía registrada durante las fechas seleccionadas.`,
          );
        }

        const estadia = manager.create(Estadia, {
          huesped,
          habitacion,
          fecha_entrada: fechaEntrada,
          fecha_salida: fechaSalida,
          precio_noche_aplicado: Number(
            habitacion.tipo_habitacion.precio_noche,
          ),
        });

        return await manager.save(estadia);
      },
    );

    this.publicar(this.construirEvento(AccionEstadia.CREADA, guardado, actor));

    return this.mapearConCalculos(guardado);
  }

  async eliminar(id: number, actor: UsuarioAutenticado): Promise<void> {
    const estadia = await this.obtenerEntidadPorId(id);

    this.validarEstadiaActiva(estadia);

    const cantidadConsumos = await this.repositorioConsumo.count({
      where: { estadia: { id: estadia.id } },
    });

    if (cantidadConsumos > 0) {
      throw new ConflictException(
        `No se puede eliminar la estadía ${estadia.id} porque tiene consumos registrados.`,
      );
    }

    const evento = this.construirEvento(
      AccionEstadia.ELIMINADA,
      estadia,
      actor,
    );

    await this.repositorioEstadia.remove(estadia);

    this.publicar(evento);
  }

  async actualizar(
    id: number,
    actualizarEstadiaDto: UpdateEstadiaDto,
    actor: UsuarioAutenticado,
  ): Promise<EstadiaConCalculos> {
    const estadia = await this.obtenerEntidadPorId(id);

    this.validarEstadiaActiva(estadia);

    // Se guarda antes de la transacción, que reemplaza estadia.habitacion.
    const habitacionOriginal = estadia.habitacion;

    const fechaEntradaFinal = actualizarEstadiaDto.fecha_entrada
      ? aFechaISO(actualizarEstadiaDto.fecha_entrada)
      : aFechaISO(estadia.fecha_entrada);
    const fechaSalidaFinal = actualizarEstadiaDto.fecha_salida
      ? aFechaISO(actualizarEstadiaDto.fecha_salida)
      : aFechaISO(estadia.fecha_salida);

    validarRangoFechas(fechaEntradaFinal, fechaSalidaFinal);

    const guardado = await this.dataSource.transaction(
      AISLAMIENTO,
      async (manager) => {
        let huespedFinal = estadia.huesped;

        if (actualizarEstadiaDto.huesped_id !== undefined) {
          huespedFinal = await this.obtenerHuespedOFallar(
            manager,
            actualizarEstadiaDto.huesped_id,
          );
        }

        const cambiaHabitacion =
          actualizarEstadiaDto.habitacion_id !== undefined &&
          actualizarEstadiaDto.habitacion_id !== estadia.habitacion.id;

        const habitacionFinal = await this.bloquearHabitacion(
          manager,
          actualizarEstadiaDto.habitacion_id ?? estadia.habitacion.id,
        );

        // El precio aplicado solo cambia si cambia la habitación; si no, se
        // conserva el precio histórico con el que se registró la estadía.
        const precioNocheAplicado = cambiaHabitacion
          ? Number(habitacionFinal.tipo_habitacion.precio_noche)
          : Number(estadia.precio_noche_aplicado);

        const existeConflicto = await this.existeSolapamiento(
          manager,
          habitacionFinal.id,
          fechaEntradaFinal,
          fechaSalidaFinal,
          id,
        );

        if (existeConflicto) {
          throw new ConflictException(
            `La habitación ${habitacionFinal.numero} ya tiene una estadía registrada durante las fechas seleccionadas.`,
          );
        }

        const consumos = await manager.find(Consumo, {
          where: { estadia: { id } },
        });

        const consumoFueraDeRango = consumos.find(
          (consumo) =>
            !estaDentroDelRango(
              consumo.fecha,
              fechaEntradaFinal,
              fechaSalidaFinal,
            ),
        );

        if (consumoFueraDeRango) {
          throw new ConflictException(
            `No se pueden cambiar las fechas: el consumo ${consumoFueraDeRango.id} quedaría fuera de la estadía.`,
          );
        }

        estadia.huesped = huespedFinal;
        estadia.habitacion = habitacionFinal;
        estadia.fecha_entrada = fechaEntradaFinal;
        estadia.fecha_salida = fechaSalidaFinal;
        estadia.precio_noche_aplicado = precioNocheAplicado;

        return await manager.save(estadia);
      },
    );

    const cambioDeHabitacion = habitacionOriginal.id !== guardado.habitacion.id;
    this.publicar(
      this.construirEvento(
        AccionEstadia.MODIFICADA,
        guardado,
        actor,
        cambioDeHabitacion ? habitacionOriginal : null,
      ),
    );

    return this.mapearConCalculos(guardado);
  }

  /**
   * Anula una reserva que no se va a usar y libera la habitación.
   * Solo se cancelan estadías activas y sin consumos (si el huésped ya
   * consumió algo, la estadía se cierra con check-out).
   */
  async cancelar(
    id: number,
    actor: UsuarioAutenticado,
  ): Promise<EstadiaConCalculos> {
    await this.dataSource.transaction(AISLAMIENTO, async (manager) => {
      const estadia = await manager.findOne(Estadia, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!estadia) {
        throw new NotFoundException(`No existe la estadía con ID ${id}`);
      }

      this.validarEstadiaActiva(estadia);

      const cantidadConsumos = await manager.count(Consumo, {
        where: { estadia: { id } },
      });

      if (cantidadConsumos > 0) {
        throw new ConflictException(
          `No se puede cancelar la estadía ${id} porque tiene consumos; usa el check-out.`,
        );
      }

      estadia.estado = EstadoEstadia.CANCELADA;
      await manager.save(estadia);
    });

    const cancelada = await this.obtenerEntidadPorId(id);
    this.publicar(
      this.construirEvento(AccionEstadia.CANCELADA, cancelada, actor),
    );

    return this.mapearConCalculos(cancelada);
  }

  /**
   * Registra la salida del huésped y cierra la cuenta.
   * - No se permite antes de la fecha de entrada.
   * - Si el huésped se va antes de lo previsto, la fecha de salida se acorta
   *   al día del check-out (mínimo una noche y sin dejar consumos fuera), de
   *   modo que se cobran solo las noches usadas y la habitación queda libre.
   * Devuelve la cuenta final de la estadía.
   */
  async checkOut(
    id: number,
    actor: UsuarioAutenticado,
  ): Promise<CuentaHuesped> {
    await this.dataSource.transaction(AISLAMIENTO, async (manager) => {
      const estadia = await manager.findOne(Estadia, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!estadia) {
        throw new NotFoundException(`No existe la estadía con ID ${id}`);
      }

      this.validarEstadiaActiva(estadia);

      const ahora = new Date();
      const hoy = aFechaISO(ahora);
      const fechaEntrada = aFechaISO(estadia.fecha_entrada);

      if (hoy < fechaEntrada) {
        throw new BadRequestException(
          `No se puede hacer check-out antes de la fecha de entrada (${fechaEntrada}).`,
        );
      }

      if (hoy < aFechaISO(estadia.fecha_salida)) {
        const consumos = await manager.find(Consumo, {
          where: { estadia: { id } },
        });

        const ultimoDiaConConsumo = consumos
          .map((consumo) => aFechaISO(consumo.fecha))
          .reduce((maximo, dia) => (dia > maximo ? dia : maximo), hoy);

        const minimoUnaNoche = sumarDias(fechaEntrada, 1);

        estadia.fecha_salida =
          ultimoDiaConConsumo > minimoUnaNoche
            ? ultimoDiaConConsumo
            : minimoUnaNoche;
      }

      estadia.estado = EstadoEstadia.FINALIZADA;
      estadia.fecha_checkout = ahora;

      await manager.save(estadia);
    });

    // El evento lleva la fecha de salida final (acortada si salió antes).
    const finalizada = await this.obtenerEntidadPorId(id);
    this.publicar(
      this.construirEvento(AccionEstadia.CHECKOUT, finalizada, actor),
    );

    return await this.consumoService.obtenerCuentaPorEstadia(id);
  }

  async obtenerTodos(): Promise<EstadiaConCalculos[]> {
    const estadias = await this.repositorioEstadia.find({
      relations: {
        huesped: true,
        habitacion: {
          tipo_habitacion: true,
        },
      },
      order: {
        id: 'ASC',
      },
    });

    return estadias.map((estadia) => this.mapearConCalculos(estadia));
  }

  async obtenerPorId(id: number): Promise<EstadiaConCalculos> {
    const estadia = await this.obtenerEntidadPorId(id);
    return this.mapearConCalculos(estadia);
  }

  private async obtenerEntidadPorId(id: number): Promise<Estadia> {
    const estadia = await this.repositorioEstadia.findOne({
      where: {
        id,
      },
      relations: {
        huesped: true,
        habitacion: {
          tipo_habitacion: true,
        },
      },
    });

    if (!estadia) {
      throw new NotFoundException(`No existe la estadía con ID ${id}`);
    }

    return estadia;
  }
}
