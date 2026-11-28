import { BadRequestException, ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConsumoService } from './consumo.service';
import { Consumo } from './entities/consumo.entity';
import { Estadia } from '../estadia/entities/estadia.entity';
import { EstadoEstadia } from '../estadia/enums/estado-estadia.enum';

describe('ConsumoService', () => {
  let service: ConsumoService;

  const repositorioConsumo = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn((datos) => datos),
    save: jest.fn(async (datos) => ({ id: 1, ...datos })),
    remove: jest.fn(),
  };

  const repositorioEstadia = {
    findOne: jest.fn(),
  };

  const estadia = {
    id: 5,
    fecha_entrada: '2026-01-10',
    fecha_salida: '2026-01-13',
    precio_noche_aplicado: '200.00',
    estado: EstadoEstadia.ACTIVA,
    fecha_checkout: null,
    habitacion: { id: 1, numero: '101', tipo_habitacion: { nombre: 'Suite' } },
    consumos: [
      {
        id: 1,
        descripcion: 'Cena',
        precio: '45.50',
        cantidad: 2,
        fecha: new Date(2026, 0, 10, 20),
      },
      {
        id: 2,
        descripcion: 'Spa',
        precio: '80.00',
        cantidad: 1,
        fecha: new Date(2026, 0, 11, 10),
      },
    ],
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    repositorioEstadia.findOne.mockResolvedValue(estadia);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConsumoService,
        { provide: getRepositoryToken(Consumo), useValue: repositorioConsumo },
        { provide: getRepositoryToken(Estadia), useValue: repositorioEstadia },
      ],
    }).compile();

    service = module.get<ConsumoService>(ConsumoService);
  });

  it('rechaza un consumo con fecha fuera de la estadía', async () => {
    await expect(
      service.crear({
        estadia_id: 5,
        descripcion: 'Minibar',
        precio: 10,
        fecha: '2026-01-20T12:00:00',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(repositorioConsumo.save).not.toHaveBeenCalled();
  });

  it('registra un consumo dentro de la estadía con cantidad 1 por defecto', async () => {
    await service.crear({
      estadia_id: 5,
      descripcion: 'Minibar',
      precio: 10,
      fecha: '2026-01-13T09:00:00',
    });

    expect(repositorioConsumo.create).toHaveBeenCalledWith(
      expect.objectContaining({ cantidad: 1, estadia }),
    );
    expect(repositorioConsumo.save).toHaveBeenCalled();
  });

  it('valida la fecha contra la nueva estadía al cambiar de estadía', async () => {
    repositorioConsumo.findOne.mockResolvedValue({
      id: 1,
      fecha: new Date(2026, 0, 11, 10),
      estadia,
    });
    repositorioEstadia.findOne.mockResolvedValue({
      ...estadia,
      id: 6,
      fecha_entrada: '2026-02-01',
      fecha_salida: '2026-02-03',
    });

    await expect(service.actualizar(1, { estadia_id: 6 })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('calcula la cuenta del huésped', async () => {
    const cuenta = await service.obtenerCuentaPorEstadia(5);

    expect(cuenta).toMatchObject({
      estadia_id: 5,
      habitacion_numero: '101',
      tipo_habitacion: 'Suite',
      noches: 3,
      precio_noche_aplicado: 200,
      subtotal_estadia: 600,
      total_consumos: 171,
      total_acumulado: 771,
    });
    expect(cuenta.consumos.map((c) => c.total)).toEqual([91, 80]);
  });

  describe('con la estadía finalizada (después del check-out)', () => {
    const finalizada = { ...estadia, estado: EstadoEstadia.FINALIZADA };

    it('no permite registrar consumos', async () => {
      repositorioEstadia.findOne.mockResolvedValue(finalizada);

      await expect(
        service.crear({
          estadia_id: 5,
          descripcion: 'Minibar',
          precio: 10,
          fecha: '2026-01-11T12:00:00',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('no permite editar ni eliminar consumos', async () => {
      repositorioConsumo.findOne.mockResolvedValue({
        id: 1,
        fecha: new Date(2026, 0, 11, 10),
        estadia: finalizada,
      });

      await expect(service.actualizar(1, { cantidad: 3 })).rejects.toThrow(
        ConflictException,
      );
      await expect(service.eliminar(1)).rejects.toThrow(ConflictException);
      expect(repositorioConsumo.remove).not.toHaveBeenCalled();
    });

    it('la cuenta informa el estado de la estadía', async () => {
      repositorioEstadia.findOne.mockResolvedValue(finalizada);

      const cuenta = await service.obtenerCuentaPorEstadia(5);

      expect(cuenta.estado).toBe(EstadoEstadia.FINALIZADA);
      expect(cuenta.fecha_entrada).toBe('2026-01-10');
    });
  });
});
