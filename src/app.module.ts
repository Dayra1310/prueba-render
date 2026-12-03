import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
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
import { TiempoRealModule } from './tiempo-real/tiempo-real.module';
import { RateLimitModule } from './rate-limit/rate-limit.module';

@Module({
  imports: [
    appModule,
    // Bus de eventos de dominio: los servicios publican cambios y otros
    // módulos (tiempo real, notificaciones) los escuchan sin acoplarse.
    EventEmitterModule.forRoot(),
    RateLimitModule,
    DatabaseModule,
    HabitacionModule,
    TipoHabitacionModule,
    HuespedModule,
    EstadiaModule,
    ConsumoModule,
    UsuarioModule,
    AuthModule,
    TiempoRealModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Traduce errores de MySQL (duplicados, claves foráneas) a 409/400.
    { provide: APP_FILTER, useClass: ErrorBaseDatosFilter },
  ],
})
export class AppModule {}
