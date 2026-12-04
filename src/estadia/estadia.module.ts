import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Estadia } from './entities/estadia.entity';
import { Huesped } from '../huesped/entities/huesped.entity';
import { Habitacion } from '../habitacion/entities/habitacion.entity';
import { Consumo } from '../consumo/entities/consumo.entity';
import { EstadiaController } from './estadia.controller';
import { EstadiaService } from './estadia.service';
import { ConsumoModule } from '../consumo/consumo.module';
import { MailModule } from '../mail/mail.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Estadia,
      Huesped,
      Habitacion,
      Consumo,
    ]),
    ConsumoModule,
    MailModule,
  ],
  controllers: [
    EstadiaController,
  ],
  providers: [
    EstadiaService,
  ],
})
export class EstadiaModule {}
