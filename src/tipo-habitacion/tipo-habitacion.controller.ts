import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post,} from '@nestjs/common';
import { TipoHabitacionService } from './tipo-habitacion.service';
import { CreateTipoHabitacionDto } from './dto/create-tipo-habitacion.dto';
import { UpdateTipoHabitacionDto } from './dto/update-tipo-habitacion.dto';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { Rol } from '../usuario/enums/rol.enum';

@ApiTags('Tipos de habitación')
@ApiBearerAuth()
@Controller('tipos-habitacion')
export class TipoHabitacionController {
  constructor( private readonly tipoHabitacionService: TipoHabitacionService,) {}

  @Roles(Rol.ADMIN)
  @Post()
  crear(@Body() crearTipoHabitacionDto: CreateTipoHabitacionDto,) {
    return this.tipoHabitacionService.crear(
      crearTipoHabitacionDto,
    );
  }

  @Get()
  obtenerTodos() {
    return this.tipoHabitacionService.obtenerTodos();
  }

  @Get(':id')
  obtenerPorId( @Param('id', ParseIntPipe) id: number,) {
    return this.tipoHabitacionService.obtenerPorId(id);
  }

  @Roles(Rol.ADMIN)
  @Patch(':id')
  actualizar( @Param('id', ParseIntPipe) id: number, @Body() actualizarTipoHabitacionDto: UpdateTipoHabitacionDto,) {
    return this.tipoHabitacionService.actualizar(
      id,
      actualizarTipoHabitacionDto,
    );
  }

  @Roles(Rol.ADMIN)
  @Delete(':id')
  eliminar( @Param('id', ParseIntPipe) id: number,) {
    return this.tipoHabitacionService.eliminar(id);
  }
}