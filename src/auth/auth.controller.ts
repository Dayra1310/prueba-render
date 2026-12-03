import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { CambiarPasswordDto } from './dto/cambiar-password.dto';
import { Publico } from './decorators/publico.decorator';
import { UsuarioActual } from './decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from './interfaces/usuario-autenticado.interface';
import { RateLimit } from '../rate-limit/rate-limit-policy.decorator';

@ApiTags('Autenticación')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /** Inicia sesión con usuario (o correo) y contraseña y devuelve un token JWT. */
  @Publico()
  @RateLimit('login')
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }

  /** Datos del usuario autenticado. */
  @ApiBearerAuth()
  @Get('perfil')
  perfil(@UsuarioActual() usuario: UsuarioAutenticado) {
    return this.authService.perfil(usuario);
  }

  /** Cambia la contraseña del usuario autenticado. */
  @ApiBearerAuth()
  @Patch('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  cambiarPassword(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() cambiarPasswordDto: CambiarPasswordDto,
  ) {
    return this.authService.cambiarPassword(usuario, cambiarPasswordDto);
  }
}
