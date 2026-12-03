import { ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { TipoHabitacionService } from '../../../src/tipo-habitacion/tipo-habitacion.service';
import { TipoHabitacion } from '../../../src/tipo-habitacion/entities/tipo-habitacion.entity';
import { Habitacion } from '../../../src/habitacion/entities/habitacion.entity';

describe('TipoHabitacionService', () => {
  let service: TipoHabitacionService;

  const repositorioTipoHabitacion = {
    findOne: jest.fn(),
    create: jest.fn((datos) => datos),
    save: jest.fn(async (datos) => ({ id: 1, ...datos })),
    remove: jest.fn(),
  };

  const repositorioHabitacion = {
    count: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TipoHabitacionService,
        {
          provide: getRepositoryToken(TipoHabitacion),
          useValue: repositorioTipoHabitacion,
        },
        {
          provide: getRepositoryToken(Habitacion),
          useValue: repositorioHabitacion,
        },
      ],
    }).compile();

    service = module.get<TipoHabitacionService>(TipoHabitacionService);
  });

  it('no permite crear dos tipos con el mismo nombre', async () => {
    repositorioTipoHabitacion.findOne.mockResolvedValue({
      id: 1,
      nombre: 'Suite',
    });

    await expect(
      service.crear({ nombre: 'Suite', precio_noche: 300 }),
    ).rejects.toThrow(ConflictException);
    expect(repositorioTipoHabitacion.save).not.toHaveBeenCalled();
  });

  it('no elimina un tipo que tiene habitaciones asociadas', async () => {
    repositorioTipoHabitacion.findOne.mockResolvedValue({
      id: 1,
      nombre: 'Suite',
    });
    repositorioHabitacion.count.mockResolvedValue(2);

    await expect(service.eliminar(1)).rejects.toThrow(ConflictException);
    expect(repositorioTipoHabitacion.remove).not.toHaveBeenCalled();
  });

  it('elimina un tipo sin habitaciones', async () => {
    const tipo = { id: 1, nombre: 'Suite' };
    repositorioTipoHabitacion.findOne.mockResolvedValue(tipo);
    repositorioHabitacion.count.mockResolvedValue(0);

    await service.eliminar(1);

    expect(repositorioTipoHabitacion.remove).toHaveBeenCalledWith(tipo);
  });
});
