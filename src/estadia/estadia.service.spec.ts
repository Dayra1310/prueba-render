import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { EstadiaService } from './estadia.service';
import { Estadia } from './entities/estadia.entity';
import { Consumo } from '../consumo/entities/consumo.entity';
import { Huesped } from '../huesped/entities/huesped.entity';
import { Habitacion } from '../habitacion/entities/habitacion.entity';

describe('EstadiaService', () => {
  let service: EstadiaService;

  const huesped = { id: 1, nombre: 'Ana', apellido: 'Pérez', documento: '123' };
  const tipoSuite = { id: 1, nombre: 'Suite', precio_noche: '250.00' };
  const habitacion101 = {
    id: 1,
    numero: '101',
    piso: 1,
    tipo_habitacion: tipoSuite,
  };
  const habitacion102 = {
    id: 2,
    numero: '102',
    piso: 1,
    tipo_habitacion: { id: 2, nombre: 'Doble', precio_noche: '180.00' },
  };

  let cantidadSolapadas: number;
  let consumosDeLaEstadia: Partial<Consumo>[];

  const consultaSolapamiento = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getCount: jest.fn(async () => cantidadSolapadas),
  };

  const habitaciones = [habitacion101, habitacion102];

  const manager = {
    findOne: jest.fn(async (entidad, opciones) => {
      if (entidad === Huesped) {
        return opciones.where.id === huesped.id ? huesped : null;
      }
      if (entidad === Habitacion) {
        return habitaciones.find((h) => h.id === opciones.where.id) ?? null;
      }
      return null;
    }),
    findOneOrFail: jest.fn(async (_entidad, opciones) =>
      habitaciones.find((h) => h.id === opciones.where.id),
    ),
    find: jest.fn(async () => consumosDeLaEstadia),
    createQueryBuilder: jest.fn(() => consultaSolapamiento),
    create: jest.fn((_entidad, datos) => ({ ...datos })),
    save: jest.fn(async (estadia) => ({ id: estadia.id ?? 10, ...estadia })),
  };

  const dataSource = {
    transaction: jest.fn(async (trabajo) => trabajo(manager)),
  };

  const repositorioEstadia = {
    findOne: jest.fn(),
    find: jest.fn(),
    remove: jest.fn(),
  };

  const repositorioConsumo = {
    count: jest.fn(),
  };

  const estadiaExistente = () => ({
    id: 5,
    huesped,
    habitacion: habitacion101,
    fecha_entrada: '2026-01-10',
    fecha_salida: '2026-01-13',
    precio_noche_aplicado: '200.00',
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    cantidadSolapadas = 0;
    consumosDeLaEstadia = [];

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EstadiaService,
        { provide: getRepositoryToken(Estadia), useValue: repositorioEstadia },
        { provide: getRepositoryToken(Consumo), useValue: repositorioConsumo },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();

    service = module.get<EstadiaService>(EstadiaService);
  });

  describe('crear', () => {
    const dto = {
      huesped_id: 1,
      habitacion_id: 1,
      fecha_entrada: '2026-01-10',
      fecha_salida: '2026-01-13',
    };

    it('rechaza fechas inválidas antes de abrir la transacción', async () => {
      await expect(
        service.crear({ ...dto, fecha_salida: '2026-01-10' }),
      ).rejects.toThrow(BadRequestException);
      expect(dataSource.transaction).not.toHaveBeenCalled();
    });

    it('responde 404 si el huésped no existe', async () => {
      await expect(service.crear({ ...dto, huesped_id: 99 })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('bloquea la habitación y rechaza fechas solapadas', async () => {
      cantidadSolapadas = 1;

      await expect(service.crear(dto)).rejects.toThrow(ConflictException);

      expect(manager.findOne).toHaveBeenCalledWith(Habitacion, {
        where: { id: 1 },
        lock: { mode: 'pessimistic_write' },
      });
      expect(manager.save).not.toHaveBeenCalled();
    });

    it('guarda las fechas sin desfase, congela el precio y calcula el subtotal', async () => {
      const resultado = await service.crear(dto);

      expect(manager.create).toHaveBeenCalledWith(
        Estadia,
        expect.objectContaining({
          fecha_entrada: '2026-01-10',
          fecha_salida: '2026-01-13',
          precio_noche_aplicado: 250,
        }),
      );
      expect(resultado).toMatchObject({
        fecha_entrada: '2026-01-10',
        fecha_salida: '2026-01-13',
        noches: 3,
        precio_noche_aplicado: 250,
        subtotal: 750,
      });
    });
  });

  describe('actualizar', () => {
    it('conserva el precio histórico si no cambia la habitación', async () => {
      repositorioEstadia.findOne.mockResolvedValue(estadiaExistente());

      const resultado = await service.actualizar(5, {
        habitacion_id: 1,
        fecha_salida: '2026-01-14',
      });

      expect(resultado.precio_noche_aplicado).toBe(200);
      expect(resultado.noches).toBe(4);
      expect(resultado.subtotal).toBe(800);
    });

    it('aplica la tarifa vigente si cambia de habitación', async () => {
      repositorioEstadia.findOne.mockResolvedValue(estadiaExistente());

      const resultado = await service.actualizar(5, { habitacion_id: 2 });

      expect(resultado.precio_noche_aplicado).toBe(180);
    });

    it('no permite fechas que dejen consumos fuera de la estadía', async () => {
      repositorioEstadia.findOne.mockResolvedValue(estadiaExistente());
      consumosDeLaEstadia = [{ id: 7, fecha: new Date(2026, 0, 12, 20) }];

      await expect(
        service.actualizar(5, { fecha_salida: '2026-01-11' }),
      ).rejects.toThrow(ConflictException);
      expect(manager.save).not.toHaveBeenCalled();
    });
  });

  describe('eliminar', () => {
    it('no elimina una estadía con consumos', async () => {
      repositorioEstadia.findOne.mockResolvedValue(estadiaExistente());
      repositorioConsumo.count.mockResolvedValue(2);

      await expect(service.eliminar(5)).rejects.toThrow(ConflictException);
      expect(repositorioEstadia.remove).not.toHaveBeenCalled();
    });

    it('elimina una estadía sin consumos', async () => {
      const estadia = estadiaExistente();
      repositorioEstadia.findOne.mockResolvedValue(estadia);
      repositorioConsumo.count.mockResolvedValue(0);

      await service.eliminar(5);

      expect(repositorioEstadia.remove).toHaveBeenCalledWith(estadia);
    });
  });
});
