import { Test, TestingModule } from '@nestjs/testing';
import { HabitacionController } from './habitacion.controller';
import { HabitacionService } from './habitacion.service';

describe('HabitacionController', () => {
  let controller: HabitacionController;

  const servicio = {
    obtenerTodos: jest.fn().mockResolvedValue([]),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HabitacionController],
      providers: [{ provide: HabitacionService, useValue: servicio }],
    }).compile();

    controller = module.get<HabitacionController>(HabitacionController);
  });

  it('delega la consulta del listado en el servicio', async () => {
    await expect(controller.obtenerTodos()).resolves.toEqual([]);
    expect(servicio.obtenerTodos).toHaveBeenCalled();
  });
});
