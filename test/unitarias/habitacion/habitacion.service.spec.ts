import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { HabitacionService } from '../../../src/habitacion/habitacion.service';
import { Habitacion } from '../../../src/habitacion/entities/habitacion.entity';
import { TipoHabitacion } from '../../../src/tipo-habitacion/entities/tipo-habitacion.entity';
import { Estadia } from '../../../src/estadia/entities/estadia.entity';

describe('HabitacionService', () => {
  let service: HabitacionService;

  const consulta = {
    innerJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getMany: jest.fn(),
  };

  const repositorioHabitacion = {
    findOne: jest.fn(),
    create: jest.fn((datos) => datos),
    save: jest.fn(async (datos) => ({ id: 1, ...datos })),
    remove: jest.fn(),
    createQueryBuilder: jest.fn(() => consulta),
  };

  const repositorioTipoHabitacion = {
    findOne: jest.fn(),
  };

  const repositorioEstadia = {
    count: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HabitacionService,
        {
          provide: getRepositoryToken(Habitacion),
          useValue: repositorioHabitacion,
        },
        {
          provide: getRepositoryToken(TipoHabitacion),
          useValue: repositorioTipoHabitacion,
        },
        { provide: getRepositoryToken(Estadia), useValue: repositorioEstadia },
      ],
    }).compile();

    service = module.get<HabitacionService>(HabitacionService);
  });

  it('no crea una habitación si el tipo no existe', async () => {
    repositorioHabitacion.findOne.mockResolvedValue(null);
    repositorioTipoHabitacion.findOne.mockResolvedValue(null);

    await expect(
      service.crear({ numero: '101', piso: 1, tipo_habitacion_id: 9 }),
    ).rejects.toThrow(NotFoundException);
  });

  it('no elimina una habitación con historial de estadías', async () => {
    repositorioHabitacion.findOne.mockResolvedValue({ id: 1, numero: '101' });
    repositorioEstadia.count.mockResolvedValue(3);

    await expect(service.eliminar(1)).rejects.toThrow(ConflictException);
    expect(repositorioHabitacion.remove).not.toHaveBeenCalled();
  });

  describe('obtenerDisponibles', () => {
    it('rechaza un rango de fechas inválido', async () => {
      await expect(
        service.obtenerDisponibles({
          fecha_entrada: '2026-01-12',
          fecha_salida: '2026-01-10',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(repositorioHabitacion.createQueryBuilder).not.toHaveBeenCalled();
    });

    it('excluye las habitaciones con estadías solapadas en el rango', async () => {
      const disponibles = [{ id: 2, numero: '102' }];
      consulta.getMany.mockResolvedValue(disponibles);

      const resultado = await service.obtenerDisponibles({
        fecha_entrada: '2026-01-10',
        fecha_salida: '2026-01-12',
      });

      expect(resultado).toBe(disponibles);
      expect(consulta.where).toHaveBeenCalledWith(
        expect.stringContaining('NOT EXISTS'),
        { fechaEntrada: '2026-01-10', fechaSalida: '2026-01-12' },
      );
      expect(consulta.where).toHaveBeenCalledWith(
        expect.stringContaining("estadia.estado <> 'CANCELADA'"),
        expect.anything(),
      );
      expect(consulta.andWhere).not.toHaveBeenCalled();
    });

    it('filtra por tipo de habitación cuando se indica', async () => {
      consulta.getMany.mockResolvedValue([]);

      await service.obtenerDisponibles({
        fecha_entrada: '2026-01-10',
        fecha_salida: '2026-01-12',
        tipo_habitacion_id: 3,
      });

      expect(consulta.andWhere).toHaveBeenCalledWith(
        'tipo_habitacion.id = :tipoHabitacionId',
        { tipoHabitacionId: 3 },
      );
    });
  });
});
