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
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UsuarioService } from './usuario.service';
import { CreateUsuarioDto } from './dto/create-usuario.dto';
import { UpdateUsuarioDto } from './dto/update-usuario.dto';
import { Rol } from './enums/rol.enum';
import { Roles } from '../auth/decorators/roles.decorator';
import { UsuarioActual } from '../auth/decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../auth/interfaces/usuario-autenticado.interface';

@ApiTags('Usuarios')
@ApiBearerAuth()
@Roles(Rol.ADMIN)
@Controller('usuarios')
export class UsuarioController {
  constructor(private readonly usuarioService: UsuarioService) {}

  @Post()
  crear(@Body() crearUsuarioDto: CreateUsuarioDto) {
    return this.usuarioService.crear(crearUsuarioDto);
  }

  @Get()
  obtenerTodos() {
    return this.usuarioService.obtenerTodos();
  }

  @Get(':id')
  obtenerPorId(@Param('id', ParseIntPipe) id: number) {
    return this.usuarioService.obtenerPorId(id);
  }

  @Patch(':id')
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() actualizarUsuarioDto: UpdateUsuarioDto,
    @UsuarioActual() actual: UsuarioAutenticado,
  ) {
    return this.usuarioService.actualizar(id, actualizarUsuarioDto, actual);
  }

  /** Desactiva la cuenta (no se borra para conservar la trazabilidad). */
  @Delete(':id')
  desactivar(
    @Param('id', ParseIntPipe) id: number,
    @UsuarioActual() actual: UsuarioAutenticado,
  ) {
    return this.usuarioService.desactivar(id, actual);
  }
}
