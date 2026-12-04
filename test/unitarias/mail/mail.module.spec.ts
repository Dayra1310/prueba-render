import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { createTransport } from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { MailModule } from '../../../src/mail/mail.module';

jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));

describe('MailModule', () => {
  const crearTransporte = createTransport as jest.MockedFunction<
    typeof createTransport
  >;

  beforeEach(() => {
    jest.clearAllMocks();
    crearTransporte.mockReturnValue({ sendMail: jest.fn() } as never);
  });

  it('inyecta un transporter Gmail con TLS en el puerto 465', async () => {
    const valores: Record<string, unknown> = {
      MAIL_HOST: 'smtp.gmail.com',
      MAIL_PORT: 465,
      MAIL_SECURE: true,
      MAIL_USER: 'reservas@gmail.com',
      MAIL_PASS: 'secreto-de-prueba',
    };
    const configService = {
      get: jest.fn(
        (clave: string, valorPorDefecto?: unknown) =>
          valores[clave] ?? valorPorDefecto,
      ),
    } as unknown as ConfigService;

    const modulo = await Test.createTestingModule({
      imports: [MailModule],
    })
      .overrideProvider(ConfigService)
      .useValue(configService)
      .compile();

    expect(modulo.get<Transporter>('MAIL_TRANSPORTER')).toBeDefined();
    expect(crearTransporte).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        auth: {
          user: 'reservas@gmail.com',
          pass: 'secreto-de-prueba',
        },
      }),
    );

    await modulo.close();
  });
});
