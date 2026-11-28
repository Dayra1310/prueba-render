import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from './database/database.module';
import { appModule } from './config/config.module';
import { HabitacionModule } from './habitacion/habitacion.module';
import { TipoHabitacionModule } from './tipo-habitacion/tipo-habitacion.module';
import { HuespedModule } from './huesped/huesped.module';
import { EstadiaModule } from './estadia/estadia.module';
import { ConsumoModule } from './consumo/consumo.module';
import { UsuarioModule } from './usuario/usuario.module';
import { AuthModule } from './auth/auth.module';
import { ErrorBaseDatosFilter } from './common/filtros/error-base-datos.filter';

@Module({
  imports: [
    appModule,
    DatabaseModule,
    HabitacionModule,
    TipoHabitacionModule,
    HuespedModule,
    EstadiaModule,
    ConsumoModule,
    UsuarioModule,
    AuthModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Traduce errores de MySQL (duplicados, claves foráneas) a 409/400.
    { provide: APP_FILTER, useClass: ErrorBaseDatosFilter },
  ],
})
export class AppModule {}
