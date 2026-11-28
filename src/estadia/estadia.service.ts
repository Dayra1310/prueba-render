import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { Estadia } from './entities/estadia.entity';
import { Huesped } from '../huesped/entities/huesped.entity';
import { Habitacion } from '../habitacion/entities/habitacion.entity';
import { Consumo } from '../consumo/entities/consumo.entity';
import { CreateEstadiaDto } from './dto/create-estadia.dto';
import { UpdateEstadiaDto } from './dto/update-estadia.dto';
import {
  aFechaISO,
  estaDentroDelRango,
  validarRangoFechas,
} from '../common/utils/fechas.util';

export interface EstadiaConCalculos {
  id: number;
  huesped: Huesped;
  habitacion: Habitacion;
  fecha_entrada: string;
  fecha_salida: string;
  precio_noche_aplicado: number;
  noches: number;
  subtotal: number;
}

@Injectable()
export class EstadiaService {
  constructor(
    @InjectRepository(Estadia)
    private readonly repositorioEstadia: Repository<Estadia>,

    @InjectRepository(Consumo)
    private readonly repositorioConsumo: Repository<Consumo>,

    private readonly dataSource: DataSource,
  ) {}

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
      noches,
      subtotal,
    };
  }

  async crear(crearEstadiaDto: CreateEstadiaDto): Promise<EstadiaConCalculos> {
    const fechaEntrada = aFechaISO(crearEstadiaDto.fecha_entrada);
    const fechaSalida = aFechaISO(crearEstadiaDto.fecha_salida);

    validarRangoFechas(fechaEntrada, fechaSalida);

    const guardado = await this.dataSource.transaction(async (manager) => {
      const huesped = await this.obtenerHuespedOFallar(
        manager,
        crearEstadiaDto.huesped_id,
      );

      const habitacion = await this.bloquearHabitacion(
        manager,
        crearEstadiaDto.habitacion_id,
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
        precio_noche_aplicado: Number(habitacion.tipo_habitacion.precio_noche),
      });

      return await manager.save(estadia);
    });

    return this.mapearConCalculos(guardado);
  }

  async eliminar(id: number): Promise<void> {
    const estadia = await this.obtenerEntidadPorId(id);

    const cantidadConsumos = await this.repositorioConsumo.count({
      where: { estadia: { id: estadia.id } },
    });

    if (cantidadConsumos > 0) {
      throw new ConflictException(
        `No se puede eliminar la estadía ${estadia.id} porque tiene consumos registrados.`,
      );
    }

    await this.repositorioEstadia.remove(estadia);
  }

  async actualizar(
    id: number,
    actualizarEstadiaDto: UpdateEstadiaDto,
  ): Promise<EstadiaConCalculos> {
    const estadia = await this.obtenerEntidadPorId(id);

    const fechaEntradaFinal = actualizarEstadiaDto.fecha_entrada
      ? aFechaISO(actualizarEstadiaDto.fecha_entrada)
      : aFechaISO(estadia.fecha_entrada);
    const fechaSalidaFinal = actualizarEstadiaDto.fecha_salida
      ? aFechaISO(actualizarEstadiaDto.fecha_salida)
      : aFechaISO(estadia.fecha_salida);

    validarRangoFechas(fechaEntradaFinal, fechaSalidaFinal);

    const guardado = await this.dataSource.transaction(async (manager) => {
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
          !estaDentroDelRango(consumo.fecha, fechaEntradaFinal, fechaSalidaFinal),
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
    });

    return this.mapearConCalculos(guardado);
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
