import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { EstadiaService } from './estadia.service';
import { CreateEstadiaDto } from './dto/create-estadia.dto';
import { UpdateEstadiaDto } from './dto/update-estadia.dto';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { Rol } from '../usuario/enums/rol.enum';

@ApiTags('Estadías')
@ApiBearerAuth()
@Controller('estadias')
export class EstadiaController {
  constructor(private readonly estadiaService: EstadiaService) {}

  @Post()
  crear(@Body() crearEstadiaDto: CreateEstadiaDto) {
    return this.estadiaService.crear(crearEstadiaDto);
  }

  /** Anula una reserva sin consumos y libera la habitación. */
  @Post(':id/cancelar')
  @HttpCode(HttpStatus.OK)
  cancelar(@Param('id', ParseIntPipe) id: number) {
    return this.estadiaService.cancelar(id);
  }

  /** Registra la salida del huésped, cierra la cuenta y devuelve la cuenta final. */
  @Post(':id/check-out')
  @HttpCode(HttpStatus.OK)
  checkOut(@Param('id', ParseIntPipe) id: number) {
    return this.estadiaService.checkOut(id);
  }

  @Get()
  obtenerTodos() {
    return this.estadiaService.obtenerTodos();
  }

  @Get(':id')
  obtenerPorId(@Param('id', ParseIntPipe) id: number) {
    return this.estadiaService.obtenerPorId(id);
  }

  @Patch(':id')
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() actualizarEstadiaDto: UpdateEstadiaDto,
  ) {
    return this.estadiaService.actualizar(id, actualizarEstadiaDto);
  }

  @Roles(Rol.ADMIN)
  @Delete(':id')
  eliminar(@Param('id', ParseIntPipe) id: number) {
    return this.estadiaService.eliminar(id);
  }
}
