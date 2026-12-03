import { Test, TestingModule } from '@nestjs/testing';
import { TipoHabitacionController } from '../../../src/tipo-habitacion/tipo-habitacion.controller';
import { TipoHabitacionService } from '../../../src/tipo-habitacion/tipo-habitacion.service';

describe('TipoHabitacionController', () => {
  let controller: TipoHabitacionController;

  const servicio = {
    obtenerTodos: jest.fn().mockResolvedValue([]),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TipoHabitacionController],
      providers: [{ provide: TipoHabitacionService, useValue: servicio }],
    }).compile();

    controller = module.get<TipoHabitacionController>(TipoHabitacionController);
  });

  it('delega la consulta del listado en el servicio', async () => {
    await expect(controller.obtenerTodos()).resolves.toEqual([]);
    expect(servicio.obtenerTodos).toHaveBeenCalled();
  });
});
