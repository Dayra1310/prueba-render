import { ConflictException, Logger } from '@nestjs/common';
import { MailService } from '../../../src/mail/mail.service';
import { EstadiaController } from '../../../src/estadia/estadia.controller';
import { EstadiaService } from '../../../src/estadia/estadia.service';
import { ConsumoService } from '../../../src/consumo/consumo.service';
import { EstadoEstadia } from '../../../src/estadia/enums/estado-estadia.enum';
import { Rol } from '../../../src/usuario/enums/rol.enum';

describe('EstadiaController - comprobante de check-out (RF-04)', () => {
  const actor = { id: 2, usuario: 'recepcion', rol: Rol.RECEPCIONISTA };
  const huesped = {
    id: 1,
    nombre: 'Ana',
    apellido: 'Pérez',
    documento: '1020304050',
    correo: 'ana@example.com',
  };
  const cuenta = {
    estadia_id: 25,
    estado: EstadoEstadia.FINALIZADA,
    fecha_entrada: '2026-12-10',
    fecha_salida: '2026-12-12',
    fecha_checkout: new Date('2026-12-12T17:30:00Z'),
    habitacion_numero: '101',
    tipo_habitacion: 'Suite',
    noches: 2,
    precio_noche_aplicado: 250000,
    subtotal_estadia: 500000,
    consumos: [],
    total_consumos: 0,
    total_acumulado: 500000,
  };
  const estadia = (estado: EstadoEstadia = EstadoEstadia.FINALIZADA) => ({
    id: 25,
    huesped,
    habitacion: { id: 2, numero: '101' },
    estado,
  });
  const enviado = { enviado: true };

  let controller: EstadiaController;
  let estadiaService: { checkOut: jest.Mock; obtenerPorId: jest.Mock };
  let mailService: { enviarComprobanteCheckout: jest.Mock };
  let consumoService: { obtenerCuentaPorEstadia: jest.Mock };

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    estadiaService = {
      checkOut: jest.fn().mockResolvedValue(cuenta),
      obtenerPorId: jest.fn().mockResolvedValue(estadia()),
    };
    mailService = {
      enviarComprobanteCheckout: jest.fn().mockResolvedValue(enviado),
    };
    consumoService = {
      obtenerCuentaPorEstadia: jest.fn().mockResolvedValue(cuenta),
    };
    controller = new EstadiaController(
      estadiaService as unknown as EstadiaService,
      mailService as unknown as MailService,
      consumoService as unknown as ConsumoService,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('envía el comprobante después de registrar el check-out', async () => {
    const resultado = await controller.checkOut(25, actor);

    expect(resultado).toEqual({ ...cuenta, notificacion: enviado });
    expect(estadiaService.checkOut).toHaveBeenCalledWith(25, actor);
    expect(mailService.enviarComprobanteCheckout).toHaveBeenCalledWith(
      cuenta,
      huesped,
    );
    expect(estadiaService.checkOut.mock.invocationCallOrder[0]).toBeLessThan(
      mailService.enviarComprobanteCheckout.mock.invocationCallOrder[0],
    );
  });

  it('no envía correo cuando el check-out es rechazado con 409', async () => {
    const rechazo = new ConflictException('La estadía 25 ya hizo check-out');
    estadiaService.checkOut.mockRejectedValue(rechazo);

    await expect(controller.checkOut(25, actor)).rejects.toBe(rechazo);
    expect(mailService.enviarComprobanteCheckout).not.toHaveBeenCalled();
  });

  it('el check-out sigue siendo exitoso si el envío del correo falla', async () => {
    mailService.enviarComprobanteCheckout.mockRejectedValue(
      new Error('fallo inesperado'),
    );

    const resultado = await controller.checkOut(25, actor);

    expect(resultado).toEqual({
      ...cuenta,
      notificacion: { enviado: false, motivo: expect.any(String) },
    });
  });

  it('el check-out sigue siendo exitoso si no se puede obtener el huésped', async () => {
    estadiaService.obtenerPorId.mockRejectedValue(new Error('BD caída'));

    const resultado = await controller.checkOut(25, actor);

    expect(resultado).toMatchObject({
      ...cuenta,
      notificacion: { enviado: false },
    });
    expect(mailService.enviarComprobanteCheckout).not.toHaveBeenCalled();
  });

  it('reenvía el comprobante de una estadía FINALIZADA con los mismos valores de la cuenta', async () => {
    const resultado = await controller.reenviarComprobante(25);

    expect(consumoService.obtenerCuentaPorEstadia).toHaveBeenCalledWith(25);
    expect(mailService.enviarComprobanteCheckout).toHaveBeenCalledWith(
      cuenta,
      huesped,
    );
    expect(resultado).toEqual({ ...cuenta, notificacion: enviado });
  });

  it.each([EstadoEstadia.ACTIVA, EstadoEstadia.CANCELADA])(
    'rechaza con 409 el reenvío de una estadía %s',
    async (estado) => {
      estadiaService.obtenerPorId.mockResolvedValue(estadia(estado));

      const intento = controller.reenviarComprobante(25);

      await expect(intento).rejects.toBeInstanceOf(ConflictException);
      await expect(intento).rejects.toMatchObject({ status: 409 });
      expect(consumoService.obtenerCuentaPorEstadia).not.toHaveBeenCalled();
      expect(mailService.enviarComprobanteCheckout).not.toHaveBeenCalled();
    },
  );
});
