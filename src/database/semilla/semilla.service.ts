import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { DataSource, EntityManager } from 'typeorm';
import { TipoHabitacion } from '../../tipo-habitacion/entities/tipo-habitacion.entity';
import { Habitacion } from '../../habitacion/entities/habitacion.entity';
import { Huesped } from '../../huesped/entities/huesped.entity';
import { Estadia } from '../../estadia/entities/estadia.entity';
import { EstadoEstadia } from '../../estadia/enums/estado-estadia.enum';
import { Consumo } from '../../consumo/entities/consumo.entity';
import { Usuario } from '../../usuario/entities/usuario.entity';
import { aFechaISO, sumarDias } from '../../common/utils/fechas.util';
import {
  CONSUMOS,
  HABITACIONES,
  HUESPEDES,
  PASSWORD_DEMO,
  TIPOS_HABITACION,
  USUARIOS,
} from './datos-demo';

/** Generador pseudoaleatorio con semilla fija: los mismos datos en cada ejecución. */
function crearAleatorio(semilla: number) {
  let estado = semilla;
  const siguiente = () => {
    estado = (estado + 0x6d2b79f5) | 0;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const entero = (min: number, max: number) =>
    min + Math.floor(siguiente() * (max - min + 1));
  return { siguiente, entero };
}

/** Fecha local (zona TZ) en un día YYYY-MM-DD a una hora dada. */
function enFecha(dia: string, hora: number, minuto = 0): Date {
  const [anio, mes, d] = dia.split('-').map(Number);
  return new Date(anio, mes - 1, d, hora, minuto);
}

interface ConsumoPlaneado {
  descripcion: string;
  precio: number;
  cantidad: number;
  fecha: Date;
}

interface EstadiaPlaneada {
  habitacion: Habitacion;
  huesped: Huesped;
  entrada: string;
  salida: string;
  estado: EstadoEstadia;
  consumos: ConsumoPlaneado[];
}

interface Resumen {
  creados: number;
  existentes: number;
}

/**
 * Carga datos de demostración sin borrar nada: crea lo que falta y deja
 * intacto lo que ya existe (tipos, habitaciones, huéspedes y usuarios se
 * buscan por su campo único; una estadía se omite si ya existe o si chocaría
 * con otra en la misma habitación). Las fechas se calculan desde hoy.
 */
@Injectable()
export class SemillaService {
  private readonly logger = new Logger('Semilla');

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
  ) {}

  async ejecutar(): Promise<void> {
    const hoy = aFechaISO(new Date());
    this.logger.log(`Cargando datos de demostración con fecha base ${hoy}`);

    await this.dataSource.transaction(async (manager) => {
      const tipos = await this.cargarTipos(manager);
      const habitaciones = await this.cargarHabitaciones(manager, tipos);
      await this.cargarUsuarios(manager);
      const huespedes = await this.cargarHuespedes(manager);
      await this.cargarEstadias(manager, habitaciones, huespedes, hoy);
    });

    this.logger.log('Datos de demostración listos.');
  }

  private informar(que: string, resumen: Resumen): void {
    this.logger.log(
      `${que}: ${resumen.creados} creados, ${resumen.existentes} ya existían`,
    );
  }

  private async cargarTipos(
    manager: EntityManager,
  ): Promise<Map<string, TipoHabitacion>> {
    const resumen: Resumen = { creados: 0, existentes: 0 };
    const tipos = new Map<string, TipoHabitacion>();

    for (const datos of TIPOS_HABITACION) {
      let tipo = await manager.findOne(TipoHabitacion, {
        where: { nombre: datos.nombre },
      });
      if (tipo) {
        resumen.existentes++;
      } else {
        tipo = await manager.save(manager.create(TipoHabitacion, datos));
        resumen.creados++;
      }
      tipos.set(datos.nombre, tipo);
    }

    this.informar('Tipos de habitación', resumen);
    return tipos;
  }

  private async cargarHabitaciones(
    manager: EntityManager,
    tipos: Map<string, TipoHabitacion>,
  ): Promise<Habitacion[]> {
    const resumen: Resumen = { creados: 0, existentes: 0 };
    const habitaciones: Habitacion[] = [];

    for (const datos of HABITACIONES) {
      let habitacion = await manager.findOne(Habitacion, {
        where: { numero: datos.numero },
        relations: { tipo_habitacion: true },
      });
      if (habitacion) {
        resumen.existentes++;
      } else {
        habitacion = await manager.save(
          manager.create(Habitacion, {
            numero: datos.numero,
            piso: datos.piso,
            tipo_habitacion: tipos.get(datos.tipo),
          }),
        );
        resumen.creados++;
      }
      habitaciones.push(habitacion);
    }

    this.informar('Habitaciones', resumen);
    return habitaciones;
  }

  private async cargarUsuarios(manager: EntityManager): Promise<void> {
    const resumen: Resumen = { creados: 0, existentes: 0 };
    const rondas = this.configService.get<number>('BCRYPT_SALT_ROUNDS', 10);
    const hash = await bcrypt.hash(PASSWORD_DEMO, rondas);

    for (const datos of USUARIOS) {
      const existe = await manager.findOne(Usuario, {
        where: { usuario: datos.usuario },
      });
      if (existe) {
        resumen.existentes++;
        continue;
      }
      await manager.save(
        manager.create(Usuario, { ...datos, password: hash, activo: true }),
      );
      resumen.creados++;
    }

    this.informar('Usuarios', resumen);
  }

  private async cargarHuespedes(manager: EntityManager): Promise<Huesped[]> {
    const resumen: Resumen = { creados: 0, existentes: 0 };
    const huespedes: Huesped[] = [];

    for (const datos of HUESPEDES) {
      let huesped = await manager.findOne(Huesped, {
        where: { documento: datos.documento },
      });
      if (huesped) {
        resumen.existentes++;
      } else {
        const correo = `${datos.nombre}.${datos.apellido}@example.com`
          .toLowerCase()
          .normalize('NFD')
          .replace(/[̀-ͯ]/g, '')
          .replace(/\s+/g, '');
        huesped = await manager.save(
          manager.create(Huesped, { ...datos, correo }),
        );
        resumen.creados++;
      }
      huespedes.push(huesped);
    }

    this.informar('Huéspedes', resumen);
    return huespedes;
  }

  /**
   * Arma la agenda de cada habitación entre hace 18 días y dentro de 10:
   * estadías pasadas finalizadas con consumos, huéspedes alojados esta noche
   * en cerca del 60 % de las habitaciones, salidas pendientes de check-out
   * hoy, reservas futuras y algunas canceladas.
   *
   * El plan completo se calcula antes de tocar la base, así cada ejecución
   * del mismo día produce exactamente el mismo plan (idempotente).
   */
  private planificarEstadias(
    habitaciones: Habitacion[],
    huespedes: Huesped[],
    hoy: string,
  ): EstadiaPlaneada[] {
    const aleatorio = crearAleatorio(2026);
    const ahora = new Date();
    const plan: EstadiaPlaneada[] = [];
    let turnoHuesped = 0;

    const agregar = (
      habitacion: Habitacion,
      entrada: string,
      salida: string,
      futura: boolean,
    ) => {
      const estado =
        salida < hoy
          ? EstadoEstadia.FINALIZADA
          : futura && aleatorio.siguiente() < 0.15
            ? EstadoEstadia.CANCELADA
            : EstadoEstadia.ACTIVA;

      // Consumos solo en estadías que ya empezaron y nunca en el futuro.
      const consumos: ConsumoPlaneado[] = [];
      if (estado !== EstadoEstadia.CANCELADA && entrada <= hoy) {
        const ultimoDia = salida < hoy ? salida : hoy;
        const dias = Math.max(
          0,
          (Date.parse(ultimoDia) - Date.parse(entrada)) / 86_400_000,
        );
        const cantidad = aleatorio.entero(1, 4);
        for (let i = 0; i < cantidad; i++) {
          const item = CONSUMOS[aleatorio.entero(0, CONSUMOS.length - 1)];
          const dia = sumarDias(entrada, aleatorio.entero(0, dias));
          const fecha = enFecha(
            dia,
            aleatorio.entero(8, 21),
            aleatorio.entero(0, 59),
          );
          const unidades = aleatorio.entero(1, item.maximo);
          if (fecha <= ahora) {
            consumos.push({ ...item, cantidad: unidades, fecha });
          }
        }
      }

      plan.push({
        habitacion,
        huesped: huespedes[turnoHuesped++ % huespedes.length],
        entrada,
        salida,
        estado,
        consumos,
      });
    };

    for (const [indice, habitacion] of habitaciones.entries()) {
      const ocupadaHoy = aleatorio.siguiente() < 0.6;
      const actual = ocupadaHoy
        ? {
            entrada: sumarDias(hoy, -aleatorio.entero(0, 3)),
            salida: sumarDias(hoy, aleatorio.entero(1, 4)),
          }
        : null;
      // Algunas habitaciones libres esta noche tienen una salida hoy.
      const entradaSaleHoy =
        !ocupadaHoy && aleatorio.siguiente() < 0.35
          ? sumarDias(hoy, -aleatorio.entero(2, 3))
          : null;

      // Pasado: hasta la estadía actual (o hasta hoy).
      const limitePasado = actual?.entrada ?? entradaSaleHoy ?? hoy;
      let cursor = sumarDias(hoy, -18 + (indice % 4));
      while (true) {
        const entrada = sumarDias(cursor, aleatorio.entero(1, 3));
        const salida = sumarDias(entrada, aleatorio.entero(2, 4));
        if (salida > limitePasado) break;
        agregar(habitacion, entrada, salida, false);
        cursor = salida;
      }
      if (entradaSaleHoy) {
        agregar(habitacion, entradaSaleHoy, hoy, false);
      }
      if (actual) {
        agregar(habitacion, actual.entrada, actual.salida, false);
      }

      // Futuro: reservas hasta dentro de 10 días.
      cursor = actual?.salida ?? sumarDias(hoy, aleatorio.entero(0, 2));
      while (true) {
        const entrada = sumarDias(cursor, aleatorio.entero(1, 3));
        const salida = sumarDias(entrada, aleatorio.entero(2, 4));
        if (entrada >= sumarDias(hoy, 10)) break;
        agregar(habitacion, entrada, salida, true);
        cursor = salida;
      }
    }

    return plan;
  }

  private async cargarEstadias(
    manager: EntityManager,
    habitaciones: Habitacion[],
    huespedes: Huesped[],
    hoy: string,
  ): Promise<void> {
    const resumen = { creadas: 0, omitidas: 0, consumos: 0 };

    for (const planeada of this.planificarEstadias(
      habitaciones,
      huespedes,
      hoy,
    )) {
      const creada = await this.crearEstadia(manager, planeada);
      if (!creada) {
        resumen.omitidas++;
        continue;
      }
      resumen.creadas++;

      for (const consumo of planeada.consumos) {
        await manager.save(
          manager.create(Consumo, {
            estadia: creada,
            descripcion: consumo.descripcion,
            precio: consumo.precio,
            cantidad: consumo.cantidad,
            fecha: consumo.fecha,
          }),
        );
        resumen.consumos++;
      }
    }

    this.logger.log(
      `Estadías: ${resumen.creadas} creadas, ${resumen.omitidas} omitidas ` +
        `(ya existían o chocaban con otra); consumos: ${resumen.consumos}`,
    );
  }

  /** Crea la estadía salvo que ya exista o se solape con otra de la habitación. */
  private async crearEstadia(
    manager: EntityManager,
    datos: EstadiaPlaneada,
  ): Promise<Estadia | null> {
    // La misma estadía (habitación y fechas) ya cargada en otra ejecución,
    // incluso si está cancelada.
    const repetida = await manager.count(Estadia, {
      where: {
        habitacion: { id: datos.habitacion.id },
        fecha_entrada: datos.entrada,
        fecha_salida: datos.salida,
      },
    });

    if (repetida > 0) {
      return null;
    }

    const solapadas = await manager
      .createQueryBuilder(Estadia, 'estadia')
      .where('estadia.habitacion_id = :habitacion', {
        habitacion: datos.habitacion.id,
      })
      .andWhere('estadia.fecha_entrada < :salida', { salida: datos.salida })
      .andWhere('estadia.fecha_salida > :entrada', { entrada: datos.entrada })
      .andWhere('estadia.estado != :cancelada', {
        cancelada: EstadoEstadia.CANCELADA,
      })
      .getCount();

    if (solapadas > 0) {
      return null;
    }

    return await manager.save(
      manager.create(Estadia, {
        huesped: datos.huesped,
        habitacion: datos.habitacion,
        fecha_entrada: datos.entrada,
        fecha_salida: datos.salida,
        precio_noche_aplicado: Number(
          datos.habitacion.tipo_habitacion.precio_noche,
        ),
        estado: datos.estado,
        fecha_checkout:
          datos.estado === EstadoEstadia.FINALIZADA
            ? enFecha(datos.salida, 11, 15)
            : null,
      }),
    );
  }
}
