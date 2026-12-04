import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { createTransport } from 'nodemailer';
import { MailService } from './mail.service';

@Module({
  imports: [ConfigModule],
  providers: [
    MailService,
    {
      provide: 'MAIL_TRANSPORTER',
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const port = Number(configService.get('MAIL_PORT', 465));
        const usuario = configService.get<string>('MAIL_USER')?.trim();
        const contrasena =
          configService.get<string>('MAIL_PASS') ||
          configService.get<string>('MAIL_PASSWORD');

        return createTransport({
          host: configService.get<string>('MAIL_HOST') || 'smtp.gmail.com',
          port,
          secure: configService.get<boolean>('MAIL_SECURE', port === 465),
          connectionTimeout: 5000,
          greetingTimeout: 5000,
          socketTimeout: 8000,
          ...(usuario && contrasena
            ? { auth: { user: usuario, pass: contrasena } }
            : {}),
        });
      },
    },
  ],
  exports: ['MAIL_TRANSPORTER', MailService],
})
export class MailModule {}
