import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Consumo } from './entities/consumo.entity';
import { Estadia } from '../estadia/entities/estadia.entity';
import { CreateConsumoDto } from './dto/create-consumo.dto';
import { UpdateConsumoDto } from './dto/update-consumo.dto';
import { EstadoEstadia } from '../estadia/enums/estado-estadia.enum';
import {
  aFechaISO,
  calcularNoches,
  estaDentroDelRango,
} from '../common/utils/fechas.util';
import { UsuarioAutenticado } from '../auth/interfaces/usuario-autenticado.interface';
import {
  ConsumoRegistradoEvento,
  EVENTO_CONSUMO_REGISTRADO,
} from './eventos/consumo-registrado.evento';

export interface CuentaHuesped {
  estadia_id: number;
  estado: EstadoEstadia;
  fecha_entrada: string;
  fecha_salida: string;
  fecha_checkout: Date | null;
  habitacion_numero: string;
  tipo_habitacion: string;
  noches: number;
  precio_noche_aplicado: number;
  subtotal_estadia: number;
  consumos: {
    id: number;
    descripcion: string;
    precio: number;
    cantidad: number;
    fecha: Date;
    total: number;
  }[];
  total_consumos: number;
  total_acumulado: number;
}

@Injectable()
export class ConsumoService {
  constructor(
    @InjectRepository(Consumo)
    private readonly repositorioConsumo: Repository<Consumo>,

    @InjectRepository(Estadia)
    private readonly repositorioEstadia: Repository<Estadia>,

    private readonly eventEmitter: EventEmitter2,
  ) {}

  /** Solo las estadías activas admiten cambios en sus consumos (tras el check-out o la cancelación, la cuenta queda cerrada). */
  private validarEstadiaActiva(estadia: Estadia): void {
    if (estadia.estado === EstadoEstadia.FINALIZADA) {
      throw new ConflictException(
        `La estadía ${estadia.id} ya hizo check-out; su cuenta está cerrada.`,
      );
    }

    if (estadia.estado === EstadoEstadia.CANCELADA) {
      throw new ConflictException(
        `La estadía ${estadia.id} está cancelada y no admite consumos.`,
      );
    }
  }

  /** Un consumo solo puede registrarse entre la fecha de entrada y la de salida de su estadía. */
  private validarFechaDentroDeEstadia(fecha: Date, estadia: Estadia): void {
    if (
      !estaDentroDelRango(fecha, estadia.fecha_entrada, estadia.fecha_salida)
    ) {
      throw new BadRequestException(
        `La fecha del consumo (${aFechaISO(fecha)}) debe estar entre ${aFechaISO(estadia.fecha_entrada)} y ${aFechaISO(estadia.fecha_salida)}, las fechas de la estadía ${estadia.id}.`,
      );
    }
  }

  private async obtenerEstadiaOFallar(estadiaId: number): Promise<Estadia> {
    const estadia = await this.repositorioEstadia.findOne({
      where: {
        id: estadiaId,
      },
      relations: {
        habitacion: {
          tipo_habitacion: true,
        },
        consumos: true,
      },
      // La cuenta lista los consumos en orden cronológico.
      order: {
        consumos: { fecha: 'ASC', id: 'ASC' },
      },
    });

    if (!estadia) {
      throw new NotFoundException(`No existe la estadía con ID ${estadiaId}`);
    }

    return estadia;
  }

  async crear(
    crearConsumoDto: CreateConsumoDto,
    actor: UsuarioAutenticado,
  ): Promise<Consumo> {
    const estadia = await this.obtenerEstadiaOFallar(
      crearConsumoDto.estadia_id,
    );

    this.validarEstadiaActiva(estadia);

    const fecha = crearConsumoDto.fecha
      ? new Date(crearConsumoDto.fecha)
      : new Date();

    this.validarFechaDentroDeEstadia(fecha, estadia);

    const consumo = this.repositorioConsumo.create({
      estadia,
      descripcion: crearConsumoDto.descripcion,
      precio: crearConsumoDto.precio,
      cantidad: crearConsumoDto.cantidad ?? 1,
      fecha,
    });

    const guardado = await this.repositorioConsumo.save(consumo);

    // Se publica después de guardar: un consumo rechazado no genera eventos.
    this.eventEmitter.emit(
      EVENTO_CONSUMO_REGISTRADO,
      new ConsumoRegistradoEvento(
        {
          id: guardado.id,
          descripcion: guardado.descripcion,
          precio: Number(guardado.precio),
          cantidad: guardado.cantidad,
          total: Number(guardado.precio) * guardado.cantidad,
        },
        estadia.id,
        { id: estadia.habitacion.id, numero: estadia.habitacion.numero },
        actor,
      ),
    );

    return guardado;
  }

  async obtenerTodos(): Promise<Consumo[]> {
    return await this.repositorioConsumo.find({
      relations: {
        estadia: true,
      },
      order: {
        id: 'ASC',
      },
    });
  }

  async obtenerPorId(id: number): Promise<Consumo> {
    const consumo = await this.repositorioConsumo.findOne({
      where: {
        id,
      },
      relations: {
        estadia: true,
      },
    });

    if (!consumo) {
      throw new NotFoundException(`No existe el consumo con ID ${id}`);
    }

    return consumo;
  }

  async actualizar(
    id: number,
    actualizarConsumoDto: UpdateConsumoDto,
  ): Promise<Consumo> {
    const consumo = await this.obtenerPorId(id);

    this.validarEstadiaActiva(consumo.estadia);

    if (actualizarConsumoDto.estadia_id !== undefined) {
      const estadia = await this.obtenerEstadiaOFallar(
        actualizarConsumoDto.estadia_id,
      );
      this.validarEstadiaActiva(estadia);
      consumo.estadia = estadia;
    }

    if (actualizarConsumoDto.descripcion !== undefined) {
      consumo.descripcion = actualizarConsumoDto.descripcion;
    }

    if (actualizarConsumoDto.precio !== undefined) {
      consumo.precio = actualizarConsumoDto.precio;
    }

    if (actualizarConsumoDto.cantidad !== undefined) {
      consumo.cantidad = actualizarConsumoDto.cantidad;
    }

    if (actualizarConsumoDto.fecha !== undefined) {
      consumo.fecha = new Date(actualizarConsumoDto.fecha);
    }

    // Se valida siempre: puede cambiar la fecha, la estadía o ambas.
    this.validarFechaDentroDeEstadia(consumo.fecha, consumo.estadia);

    return await this.repositorioConsumo.save(consumo);
  }

  async eliminar(id: number): Promise<void> {
    const consumo = await this.obtenerPorId(id);
    this.validarEstadiaActiva(consumo.estadia);
    await this.repositorioConsumo.remove(consumo);
  }

  async obtenerCuentaPorEstadia(estadiaId: number): Promise<CuentaHuesped> {
    const estadia = await this.obtenerEstadiaOFallar(estadiaId);

    const noches = calcularNoches(estadia.fecha_entrada, estadia.fecha_salida);

    const precioNocheAplicado = Number(estadia.precio_noche_aplicado);
    const subtotalEstadia = precioNocheAplicado * noches;

    const consumosDetallados = estadia.consumos.map((consumo) => {
      const total = Number(consumo.precio) * consumo.cantidad;

      return {
        id: consumo.id,
        descripcion: consumo.descripcion,
        precio: Number(consumo.precio),
        cantidad: consumo.cantidad,
        fecha: consumo.fecha,
        total,
      };
    });

    const totalConsumos = consumosDetallados.reduce(
      (acumulado, consumo) => acumulado + consumo.total,
      0,
    );

    return {
      estadia_id: estadia.id,
      estado: estadia.estado,
      fecha_entrada: aFechaISO(estadia.fecha_entrada),
      fecha_salida: aFechaISO(estadia.fecha_salida),
      fecha_checkout: estadia.fecha_checkout,
      habitacion_numero: estadia.habitacion.numero,
      tipo_habitacion: estadia.habitacion.tipo_habitacion.nombre,
      noches,
      precio_noche_aplicado: precioNocheAplicado,
      subtotal_estadia: subtotalEstadia,
      consumos: consumosDetallados,
      total_consumos: totalConsumos,
      total_acumulado: subtotalEstadia + totalConsumos,
    };
  }
}
