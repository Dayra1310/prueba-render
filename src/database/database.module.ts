import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

/**
 * Opción `ssl` de mysql2. Sin DB_SSL la conexión va sin cifrar (MySQL local);
 * con DB_SSL=true se cifra, como exigen los MySQL administrados en la nube.
 */
export function opcionesSsl(
  configService: ConfigService,
): { rejectUnauthorized: boolean } | undefined {
  if (!configService.get<boolean>('DB_SSL', false)) {
    return undefined;
  }

  return {
    rejectUnauthorized: configService.get<boolean>(
      'DB_SSL_REJECT_UNAUTHORIZED',
      true,
    ),
  };
}

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'mysql',
        host: configService.getOrThrow<string>('DB_HOST'),
        port: configService.getOrThrow<number>('DB_PORT'),
        username: configService.getOrThrow<string>('DB_USERNAME'),
        password: configService.getOrThrow<string>('DB_PASSWORD'),
        database: configService.getOrThrow<string>('DB_DATABASE'),
        autoLoadEntities: true,
        // Solo para desarrollo: con true TypeORM ajusta las tablas a las
        // entidades. En producción usa false y el script de database/.
        synchronize: configService.get<boolean>('DB_SYNCHRONIZE', false),
        logging: configService.get<boolean>('DB_LOGGING', false),
        ssl: opcionesSsl(configService),
      }),
    }),
  ],
})
export class DatabaseModule {}
