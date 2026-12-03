import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ConsumoService } from './consumo.service';
import { CreateConsumoDto } from './dto/create-consumo.dto';
import { UpdateConsumoDto } from './dto/update-consumo.dto';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { Rol } from '../usuario/enums/rol.enum';
import { UsuarioActual } from '../auth/decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../auth/interfaces/usuario-autenticado.interface';

@ApiTags('Consumos')
@ApiBearerAuth()
@Controller('consumos')
export class ConsumoController {
  constructor(private readonly consumoService: ConsumoService) {}

  @Post()
  crear(
    @Body() crearConsumoDto: CreateConsumoDto,
    @UsuarioActual() actor: UsuarioAutenticado,
  ) {
    return this.consumoService.crear(crearConsumoDto, actor);
  }

  @Get()
  obtenerTodos() {
    return this.consumoService.obtenerTodos();
  }

  @Get('cuenta/:estadiaId')
  obtenerCuenta(@Param('estadiaId', ParseIntPipe) estadiaId: number) {
    return this.consumoService.obtenerCuentaPorEstadia(estadiaId);
  }

  @Get(':id')
  obtenerPorId(@Param('id', ParseIntPipe) id: number) {
    return this.consumoService.obtenerPorId(id);
  }

  @Patch(':id')
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() actualizarConsumoDto: UpdateConsumoDto,
  ) {
    return this.consumoService.actualizar(id, actualizarConsumoDto);
  }

  @Roles(Rol.ADMIN)
  @Delete(':id')
  eliminar(@Param('id', ParseIntPipe) id: number) {
    return this.consumoService.eliminar(id);
  }
}
