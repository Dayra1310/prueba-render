import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { TypeOrmModule } from '@nestjs/typeorm';
import { appModule } from '../../config/config.module';
import { DatabaseModule } from '../database.module';
import { UsuarioModule } from '../../usuario/usuario.module';
import { SemillaService } from './semilla.service';
import { TipoHabitacion } from '../../tipo-habitacion/entities/tipo-habitacion.entity';
import { Habitacion } from '../../habitacion/entities/habitacion.entity';
import { Huesped } from '../../huesped/entities/huesped.entity';
import { Estadia } from '../../estadia/entities/estadia.entity';
import { Consumo } from '../../consumo/entities/consumo.entity';
import { Usuario } from '../../usuario/entities/usuario.entity';

/**
 * Contexto mínimo para cargar los datos de demostración: la misma
 * configuración validada y la misma conexión que la API (incluido SSL en la
 * nube). UsuarioModule crea el administrador del .env si la base está vacía.
 */
@Module({
  imports: [
    appModule,
    EventEmitterModule.forRoot(),
    DatabaseModule,
    // autoLoadEntities solo carga las entidades registradas con forFeature.
    TypeOrmModule.forFeature([
      TipoHabitacion,
      Habitacion,
      Huesped,
      Estadia,
      Consumo,
      Usuario,
    ]),
    UsuarioModule,
  ],
  providers: [SemillaService],
})
export class SemillaModule {}
