import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Huesped } from './entities/huesped.entity';
import { Estadia } from '../estadia/entities/estadia.entity';
import { HuespedController } from './huesped.controller';
import { HuespedService } from './huesped.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Huesped, Estadia]),
  ],
  controllers: [
    HuespedController,
  ],
  providers: [
    HuespedService,
  ],
  exports: [
    HuespedService,
  ],
})
export class HuespedModule {}
