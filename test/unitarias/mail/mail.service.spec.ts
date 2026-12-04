import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Transporter } from 'nodemailer';
import { MailService } from '../../../src/mail/mail.service';
import type { EstadiaConCalculos } from '../../../src/estadia/estadia.service';

describe('MailService', () => {
  const config = {
    MAIL_ENABLED: true,
    MAIL_HOST: 'smtp.gmail.com',
    MAIL_PORT: 465,
    MAIL_SECURE: true,
    MAIL_USER: 'reservas@gmail.com',
    MAIL_PASS: 'secreto-de-prueba',
    MAIL_FROM: 'BlueHorizon Resort <reservas@gmail.com>',
  };
  const sendMail = jest.fn();

  let service: MailService;
  let configService: ConfigService;

  const estadia = (
    correo: string | null = 'ana@example.com',
  ): EstadiaConCalculos =>
    ({
      id: 25,
      huesped: {
        id: 1,
        nombre: 'Ana <script>',
        apellido: 'Pérez',
        documento: '123',
        telefono: null,
        correo,
      },
      habitacion: {
        id: 2,
        numero: '101',
        tipo_habitacion: { id: 3, nombre: 'Suite', precio_noche: 250000 },
      },
      fecha_entrada: '2026-12-10',
      fecha_salida: '2026-12-12',
      precio_noche_aplicado: 250000,
      estado: 'ACTIVA' as EstadiaConCalculos['estado'],
      fecha_checkout: null,
      noches: 2,
      subtotal: 500000,
    }) as EstadiaConCalculos;

  beforeEach(() => {
    jest.clearAllMocks();
    sendMail.mockResolvedValue({ messageId: 'test-message' });

    configService = {
      get: jest.fn((clave: string, valorPorDefecto?: unknown) =>
        clave in config
          ? config[clave as keyof typeof config]
          : valorPorDefecto,
      ),
    } as unknown as ConfigService;
    service = new MailService(
      { sendMail } as unknown as Transporter,
      configService,
    );
  });

  it('compila y envía la plantilla de confirmación con los datos de la reserva', async () => {
    const resultado = await service.enviarConfirmacionReserva(estadia());

    expect(resultado).toEqual({ enviado: true });
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'BlueHorizon Resort <reservas@gmail.com>',
        to: 'ana@example.com',
        subject: expect.stringContaining('#25'),
        text: expect.stringContaining('500.000'),
        html: expect.stringContaining('Ana &lt;script&gt;'),
      }),
    );
    expect(sendMail.mock.calls[0][0].html).not.toContain('<script>');
    expect(sendMail.mock.calls[0][0].html).toContain('check-out');
    expect(sendMail.mock.calls[0][0].html).not.toContain('secreto-de-prueba');
  });

  it('compila la plantilla de cancelación y conserva los detalles de la reserva', async () => {
    const resultado = await service.enviarCancelacionReserva(estadia());

    expect(resultado).toEqual({ enviado: true });
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('cancelada'),
        html: expect.stringContaining('La reserva indicada fue anulada'),
      }),
    );
  });

  it('no intenta enviar si el huésped no tiene correo', async () => {
    const resultado = await service.enviarConfirmacionReserva(estadia(null));

    expect(resultado).toMatchObject({
      enviado: false,
      motivo: expect.stringContaining('no tiene un correo'),
    });
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('informa cuando el correo está deshabilitado', async () => {
    config.MAIL_ENABLED = false;

    const resultado = await service.enviarConfirmacionReserva(estadia());

    expect(resultado).toMatchObject({
      enviado: false,
      motivo: expect.stringContaining('deshabilitado'),
    });
    expect(sendMail).not.toHaveBeenCalled();
    config.MAIL_ENABLED = true;
  });

  it('registra el fallo SMTP e informa sin interrumpir la operación', async () => {
    const fallo = new Error('SMTP no disponible');
    sendMail.mockRejectedValue(fallo);
    const registrarError = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation();

    const resultado = await service.enviarConfirmacionReserva(estadia());

    expect(resultado).toMatchObject({
      enviado: false,
      motivo: expect.stringContaining('servidor SMTP'),
    });
    expect(registrarError).toHaveBeenCalledWith(
      expect.stringContaining('estadía 25'),
      fallo.stack,
    );
    registrarError.mockRestore();
  });
});
