import {Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query,} from '@nestjs/common';
import { HabitacionService } from './habitacion.service';
import { CreateHabitacionDto } from './dto/create-habitacion.dto';
import { UpdateHabitacionDto } from './dto/update-habitacion.dto';
import { ConsultarDisponibilidadDto } from './dto/consultar-disponibilidad.dto';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { Rol } from '../usuario/enums/rol.enum';

@ApiTags('Habitaciones')
@ApiBearerAuth()
@Controller('habitaciones')
export class HabitacionController {
  constructor(private readonly habitacionService: HabitacionService,) {}

  @Roles(Rol.ADMIN)
  @Post()
  crear( @Body() crearHabitacionDto: CreateHabitacionDto,) {
    return this.habitacionService.crear(
      crearHabitacionDto,
    );
  }

  @Get()
  obtenerTodos() {
    return this.habitacionService.obtenerTodos();
  }

  // Debe declararse antes de ':id' para que 'disponibles' no se interprete como un ID.
  @Get('disponibles')
  obtenerDisponibles(@Query() consultarDisponibilidadDto: ConsultarDisponibilidadDto,) {
    return this.habitacionService.obtenerDisponibles(
      consultarDisponibilidadDto,
    );
  }

  @Get(':id')
  obtenerPorId(@Param('id', ParseIntPipe) id: number,) {
    return this.habitacionService.obtenerPorId(id);
  }

  @Roles(Rol.ADMIN)
  @Patch(':id')
  actualizar(@Param('id', ParseIntPipe) id: number, @Body() actualizarHabitacionDto: UpdateHabitacionDto,) {
    return this.habitacionService.actualizar(
      id,
      actualizarHabitacionDto,
    );
  }

  @Roles(Rol.ADMIN)
  @Delete(':id')
  eliminar(@Param('id', ParseIntPipe) id: number,) {
    return this.habitacionService.eliminar(id);
  }
}