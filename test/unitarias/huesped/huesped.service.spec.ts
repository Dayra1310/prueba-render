import { ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { HuespedService } from '../../../src/huesped/huesped.service';
import { Huesped } from '../../../src/huesped/entities/huesped.entity';
import { Estadia } from '../../../src/estadia/entities/estadia.entity';

describe('HuespedService', () => {
  let service: HuespedService;

  const repositorioHuesped = {
    findOne: jest.fn(),
    create: jest.fn((datos) => datos),
    save: jest.fn(async (datos) => ({ id: 1, ...datos })),
    remove: jest.fn(),
  };

  const repositorioEstadia = {
    count: jest.fn(),
  };

  const huesped = { id: 1, nombre: 'Ana', apellido: 'Pérez', documento: '123' };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HuespedService,
        { provide: getRepositoryToken(Huesped), useValue: repositorioHuesped },
        { provide: getRepositoryToken(Estadia), useValue: repositorioEstadia },
      ],
    }).compile();

    service = module.get<HuespedService>(HuespedService);
  });

  it('no permite registrar dos huéspedes con el mismo documento', async () => {
    repositorioHuesped.findOne.mockResolvedValue(huesped);

    await expect(
      service.crear({ nombre: 'Otra', apellido: 'Persona', documento: '123' }),
    ).rejects.toThrow(ConflictException);
  });

  it('guarda teléfono y correo como null cuando no se envían', async () => {
    repositorioHuesped.findOne.mockResolvedValue(null);

    await service.crear({ nombre: 'Ana', apellido: 'Pérez', documento: '123' });

    expect(repositorioHuesped.create).toHaveBeenCalledWith(
      expect.objectContaining({ telefono: null, correo: null }),
    );
  });

  it('no elimina un huésped con historial de estadías', async () => {
    repositorioHuesped.findOne.mockResolvedValue(huesped);
    repositorioEstadia.count.mockResolvedValue(1);

    await expect(service.eliminar(1)).rejects.toThrow(ConflictException);
    expect(repositorioHuesped.remove).not.toHaveBeenCalled();
  });

  it('elimina un huésped sin estadías', async () => {
    repositorioHuesped.findOne.mockResolvedValue(huesped);
    repositorioEstadia.count.mockResolvedValue(0);

    await service.eliminar(1);

    expect(repositorioHuesped.remove).toHaveBeenCalledWith(huesped);
  });
});
