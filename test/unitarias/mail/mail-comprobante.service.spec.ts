import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Transporter } from 'nodemailer';
import { MailService } from '../../../src/mail/mail.service';
import type { CuentaHuesped } from '../../../src/consumo/consumo.service';
import type { Huesped } from '../../../src/huesped/entities/huesped.entity';
import { EstadoEstadia } from '../../../src/estadia/enums/estado-estadia.enum';

describe('MailService - comprobante de check-out (RF-04)', () => {
  const configBase = {
    MAIL_ENABLED: true,
    MAIL_USER: 'reservas@gmail.com',
    MAIL_PASS: 'secreto-de-prueba',
    MAIL_FROM: 'BlueHorizon Resort <reservas@gmail.com>',
  };
  let config: Record<string, unknown>;
  const sendMail = jest.fn();
  let service: MailService;

  const huesped = (correo: string | null = 'ana@example.com'): Huesped =>
    ({
      id: 1,
      nombre: 'Ana <script>',
      apellido: 'Pérez',
      documento: '1020304050',
      telefono: null,
      correo,
    }) as Huesped;

  const cuenta = (
    consumos: CuentaHuesped['consumos'] = [
      {
        id: 7,
        descripcion: 'Cena especial',
        precio: 85000,
        cantidad: 2,
        fecha: new Date('2026-12-10T20:00:00Z'),
        total: 170000,
      },
      {
        id: 8,
        descripcion: 'Lavandería',
        precio: 30000,
        cantidad: 1,
        fecha: new Date('2026-12-11T15:00:00Z'),
        total: 30000,
      },
    ],
  ): CuentaHuesped => {
    const totalConsumos = consumos.reduce((suma, c) => suma + c.total, 0);
    return {
      estadia_id: 25,
      estado: EstadoEstadia.FINALIZADA,
      fecha_entrada: '2026-12-10',
      fecha_salida: '2026-12-12',
      // 17:30 UTC = 12:30 p. m. en Bogotá (UTC-5).
      fecha_checkout: new Date('2026-12-12T17:30:00Z'),
      habitacion_numero: '101',
      tipo_habitacion: 'Suite',
      noches: 2,
      precio_noche_aplicado: 250000,
      subtotal_estadia: 500000,
      consumos,
      total_consumos: totalConsumos,
      total_acumulado: 500000 + totalConsumos,
    };
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    config = { ...configBase };
    sendMail.mockResolvedValue({ messageId: 'test-message' });

    const configService = {
      get: jest.fn((clave: string, valorPorDefecto?: unknown) =>
        clave in config ? config[clave] : valorPorDefecto,
      ),
    } as unknown as ConfigService;
    service = new MailService(
      { sendMail } as unknown as Transporter,
      configService,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const htmlEnviado = (): string =>
    (sendMail.mock.calls[0][0] as { html: string }).html;

  it('envía el comprobante con los valores de la cuenta en el HTML', async () => {
    const resultado = await service.enviarComprobanteCheckout(
      cuenta(),
      huesped(),
    );

    expect(resultado).toEqual({ enviado: true });
    expect(sendMail).toHaveBeenCalledTimes(1);
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'BlueHorizon Resort <reservas@gmail.com>',
        to: 'ana@example.com',
        subject: expect.stringContaining('#25'),
        text: expect.stringContaining('700.000'),
      }),
    );

    const html = htmlEnviado();
    expect(html).toContain('Ana &lt;script&gt; Pérez');
    expect(html).not.toContain('<script>');
    expect(html).toContain('1020304050');
    expect(html).toContain('#25');
    expect(html).toContain('101 - Suite');
    expect(html).toContain('10 de diciembre de 2026');
    expect(html).toContain('12 de diciembre de 2026');
    expect(html).toContain('250.000');
    expect(html).toContain('500.000');
    expect(html).toContain('Cena especial');
    expect(html).toContain('85.000');
    expect(html).toContain('170.000');
    expect(html).toContain('Lavandería');
    expect(html).toContain('200.000');
    expect(html).toContain('700.000');
    expect(html).toMatch(/12:30/);
    expect(html).not.toContain('Sin consumos registrados');
    expect(html).not.toContain('secreto-de-prueba');
  });

  it('no intenta enviar si el huésped no tiene correo', async () => {
    const resultado = await service.enviarComprobanteCheckout(
      cuenta(),
      huesped(null),
    );

    expect(resultado).toEqual({
      enviado: false,
      motivo: 'El huésped no tiene un correo electrónico registrado.',
    });
    expect(sendMail).not.toHaveBeenCalled();
    expect(Logger.prototype.warn).toHaveBeenCalled();
  });

  it('informa cuando el correo está deshabilitado', async () => {
    config.MAIL_ENABLED = false;

    const resultado = await service.enviarComprobanteCheckout(
      cuenta(),
      huesped(),
    );

    expect(resultado).toEqual({
      enviado: false,
      motivo: 'El envío de correos está deshabilitado en esta instalación.',
    });
    expect(sendMail).not.toHaveBeenCalled();
    expect(Logger.prototype.warn).toHaveBeenCalled();
  });

  it('informa cuando faltan las credenciales SMTP', async () => {
    delete config.MAIL_USER;
    delete config.MAIL_PASS;
    delete config.MAIL_FROM;

    const resultado = await service.enviarComprobanteCheckout(
      cuenta(),
      huesped(),
    );

    expect(resultado).toEqual({
      enviado: false,
      motivo:
        'Falta configurar MAIL_USER, MAIL_PASS y MAIL_FROM para el envío SMTP.',
    });
    expect(sendMail).not.toHaveBeenCalled();
    expect(Logger.prototype.warn).toHaveBeenCalled();
  });

  it('registra el fallo SMTP y responde sin lanzar excepciones', async () => {
    sendMail.mockRejectedValue(new Error('SMTP no disponible'));

    const resultado = await service.enviarComprobanteCheckout(
      cuenta(),
      huesped(),
    );

    expect(resultado).toEqual({
      enviado: false,
      motivo:
        'No se pudo enviar el correo al servidor SMTP; revisa su configuración y disponibilidad.',
    });
    expect(Logger.prototype.error).toHaveBeenCalledWith(
      expect.stringContaining('estadía 25'),
      expect.stringContaining('SMTP no disponible'),
    );
  });

  it('muestra "Sin consumos registrados" cuando la cuenta no tiene consumos', async () => {
    const resultado = await service.enviarComprobanteCheckout(
      cuenta([]),
      huesped(),
    );

    expect(resultado).toEqual({ enviado: true });
    const html = htmlEnviado();
    expect(html).toContain('Sin consumos registrados');
    expect(html).not.toContain('Precio unitario');
    expect(html).toContain('500.000');
  });
});
