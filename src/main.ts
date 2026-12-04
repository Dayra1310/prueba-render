import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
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

  await app.listen(puerto);
  logger.log(`API escuchando en el puerto ${puerto}`);
}
void bootstrap();
