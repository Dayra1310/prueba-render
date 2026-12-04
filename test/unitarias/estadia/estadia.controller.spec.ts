import { MailService } from '../../../src/mail/mail.service';
import { EstadiaController } from '../../../src/estadia/estadia.controller';
import { EstadiaService } from '../../../src/estadia/estadia.service';
import { Rol } from '../../../src/usuario/enums/rol.enum';

describe('EstadiaController', () => {
  const actor = { id: 2, usuario: 'recepcion', rol: Rol.RECEPCIONISTA };
  const estadia = {
    id: 25,
    huesped: { id: 1, correo: 'ana@example.com' },
    habitacion: { id: 2, numero: '101' },
    fecha_entrada: '2026-12-10',
    fecha_salida: '2026-12-12',
    noches: 2,
    subtotal: 500000,
  };
  const resultadoNotificacion = {
    enviado: false,
    motivo: 'El servidor SMTP no está disponible.',
  };

  let controller: EstadiaController;
  let estadiaService: {
    crear: jest.Mock;
    cancelar: jest.Mock;
  };
  let mailService: {
    enviarConfirmacionReserva: jest.Mock;
    enviarCancelacionReserva: jest.Mock;
  };

  beforeEach(() => {
    estadiaService = {
      crear: jest.fn().mockResolvedValue(estadia),
      cancelar: jest.fn().mockResolvedValue(estadia),
    };
    mailService = {
      enviarConfirmacionReserva: jest
        .fn()
        .mockResolvedValue(resultadoNotificacion),
      enviarCancelacionReserva: jest
        .fn()
        .mockResolvedValue(resultadoNotificacion),
    };
    controller = new EstadiaController(
      estadiaService as unknown as EstadiaService,
      mailService as unknown as MailService,
    );
  });

  it('intenta confirmar el correo después de guardar y devuelve el resultado', async () => {
    const resultado = await controller.crear(
      {
        huesped_id: 1,
        habitacion_id: 2,
        fecha_entrada: '2026-12-10',
        fecha_salida: '2026-12-12',
      },
      actor,
    );

    expect(resultado).toEqual({
      ...estadia,
      notificacion: resultadoNotificacion,
    });
    expect(estadiaService.crear.mock.invocationCallOrder[0]).toBeLessThan(
      mailService.enviarConfirmacionReserva.mock.invocationCallOrder[0],
    );
  });

  it('no envía correo cuando el registro de la reserva es rechazado', async () => {
    const rechazo = new Error('Reserva rechazada');
    estadiaService.crear.mockRejectedValue(rechazo);

    await expect(
      controller.crear(
        {
          huesped_id: 1,
          habitacion_id: 2,
          fecha_entrada: '2026-12-10',
          fecha_salida: '2026-12-12',
        },
        actor,
      ),
    ).rejects.toBe(rechazo);
    expect(mailService.enviarConfirmacionReserva).not.toHaveBeenCalled();
  });

  it('envía el aviso de cancelación después de que se confirma la cancelación', async () => {
    const resultado = await controller.cancelar(25, actor);

    expect(resultado).toEqual({
      ...estadia,
      notificacion: resultadoNotificacion,
    });
    expect(estadiaService.cancelar.mock.invocationCallOrder[0]).toBeLessThan(
      mailService.enviarCancelacionReserva.mock.invocationCallOrder[0],
    );
  });
});
