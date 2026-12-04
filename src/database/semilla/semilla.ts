import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { SemillaModule } from './semilla.module';
import { SemillaService } from './semilla.service';

/**
 * Carga los datos de demostración en la base configurada en el .env.
 *   npm run seed          (compila y ejecuta, en local)
 *   npm run seed:prod     (ya compilado, por ejemplo contra la base de Render)
 */
async function sembrar(): Promise<void> {
  const contexto = await NestFactory.createApplicationContext(SemillaModule, {
    logger: ['log', 'warn', 'error'],
  });

  try {
    await contexto.get(SemillaService).ejecutar();
  } finally {
    await contexto.close();
  }
}

sembrar().catch((error: unknown) => {
  new Logger('Semilla').error(
    'No se pudieron cargar los datos de demostración',
    error instanceof Error ? error.stack : String(error),
  );
  process.exit(1);
});
