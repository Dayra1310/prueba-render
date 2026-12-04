import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import type { Express } from 'express';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { crearPipeValidacion } from './common/validacion/validacion';
import { crearOpcionesCors, origenesPermitidos } from './config/cors';
import { AdaptadorSocketIo } from './tiempo-real/adaptador-socket-io';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  const logger = new Logger('Bootstrap');

  // Detrás del proxy de Render: la IP real del cliente llega en
  // X-Forwarded-For. Sin esto el rate limit trataría a todos como un solo
  // cliente (la IP del balanceador).
  const proxies = configService.get<number>('TRUST_PROXY', 0);
  if (proxies > 0) {
    const express = app.getHttpAdapter().getInstance() as Express;
    express.set('trust proxy', proxies);
  }

  // Cierra conexiones (base de datos, WebSockets) cuando la plataforma
  // detiene la instancia en un redespliegue.
  app.enableShutdownHooks();

  // Valida los DTOs y responde los errores en español.
  app.useGlobalPipes(crearPipeValidacion());

  const origenes = origenesPermitidos(
    configService.get<string>('CORS_ORIGIN', '*'),
  );
  const maxAge = configService.get<number>('CORS_MAX_AGE', 600);
  app.enableCors(crearOpcionesCors(origenes, maxAge));

  // WebSockets (/tiempo-real) con los mismos orígenes permitidos que HTTP.
  app.useWebSocketAdapter(new AdaptadorSocketIo(app, origenes, maxAge));

  const puerto = configService.get<number>('PORT', 3000);

  if (configService.get<boolean>('SWAGGER_ENABLED', true)) {
    const ruta = configService.get<string>('SWAGGER_PATH', 'docs');

    const configuracionSwagger = new DocumentBuilder()
      .setTitle('BlueHorizon Resort API')
      .setDescription(
        'API para la gestión del hotel boutique: habitaciones, huéspedes, estadías, consumos, check-out y usuarios. ' +
          'Inicia sesión en POST /auth/login y usa el botón "Authorize" con el token recibido.',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .build();

    const documento = SwaggerModule.createDocument(app, configuracionSwagger);
    SwaggerModule.setup(ruta, app, documento, {
      swaggerOptions: { persistAuthorization: true },
    });

    logger.log(`Documentación Swagger en http://localhost:${puerto}/${ruta}`);
  }

  // 0.0.0.0: la plataforma de despliegue necesita que la API escuche en
  // todas las interfaces, no solo en localhost.
  await app.listen(puerto, '0.0.0.0');
  logger.log(`API escuchando en el puerto ${puerto}`);
}
void bootstrap();
