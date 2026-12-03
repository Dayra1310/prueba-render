import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { EstadiaService } from './estadia.service';
import { CreateEstadiaDto } from './dto/create-estadia.dto';
import { UpdateEstadiaDto } from './dto/update-estadia.dto';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { Rol } from '../usuario/enums/rol.enum';
import { UsuarioActual } from '../auth/decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../auth/interfaces/usuario-autenticado.interface';
import { RateLimit } from '../rate-limit/rate-limit-policy.decorator';

@ApiTags('Estadías')
@ApiBearerAuth()
@Controller('estadias')
export class EstadiaController {
  constructor(private readonly estadiaService: EstadiaService) {}

  @RateLimit('escritura')
  @Post()
  crear(
    @Body() crearEstadiaDto: CreateEstadiaDto,
    @UsuarioActual() actor: UsuarioAutenticado,
  ) {
    return this.estadiaService.crear(crearEstadiaDto, actor);
  }

  /** Anula una reserva sin consumos y libera la habitación. */
  @RateLimit('escritura')
  @Post(':id/cancelar')
  @HttpCode(HttpStatus.OK)
  cancelar(
    @Param('id', ParseIntPipe) id: number,
    @UsuarioActual() actor: UsuarioAutenticado,
  ) {
    return this.estadiaService.cancelar(id, actor);
  }

  /** Registra la salida del huésped, cierra la cuenta y devuelve la cuenta final. */
  @RateLimit('escritura')
  @Post(':id/check-out')
  @HttpCode(HttpStatus.OK)
  checkOut(
    @Param('id', ParseIntPipe) id: number,
    @UsuarioActual() actor: UsuarioAutenticado,
  ) {
    return this.estadiaService.checkOut(id, actor);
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
    @UsuarioActual() actor: UsuarioAutenticado,
  ) {
    return this.estadiaService.actualizar(id, actualizarEstadiaDto, actor);
  }

  @Roles(Rol.ADMIN)
  @Delete(':id')
  eliminar(
    @Param('id', ParseIntPipe) id: number,
    @UsuarioActual() actor: UsuarioAutenticado,
  ) {
    return this.estadiaService.eliminar(id, actor);
  }
}
