import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UsuarioService } from '../usuario/usuario.service';
import { Usuario } from '../usuario/entities/usuario.entity';
import { LoginDto } from './dto/login.dto';
import { CambiarPasswordDto } from './dto/cambiar-password.dto';
import {
  PayloadJwt,
  UsuarioAutenticado,
} from './interfaces/usuario-autenticado.interface';

export interface RespuestaLogin {
  access_token: string;
  token_type: 'Bearer';
  expira_en: string;
  usuario: Pick<Usuario, 'id' | 'nombre' | 'usuario' | 'correo' | 'rol'>;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usuarioService: UsuarioService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async login(loginDto: LoginDto): Promise<RespuestaLogin> {
    const usuario = await this.usuarioService.buscarParaLogin(loginDto.usuario);

    // Mismo mensaje para usuario inexistente y contraseña incorrecta, así no
    // se revela qué usuarios existen.
    const credencialesValidas =
      usuario !== null &&
      (await this.usuarioService.compararPassword(
        loginDto.password,
        usuario.password,
      ));

    if (!usuario || !credencialesValidas) {
      throw new UnauthorizedException('Usuario o contraseña incorrectos');
    }

    if (!usuario.activo) {
      throw new UnauthorizedException('El usuario está inactivo');
    }

    const payload: PayloadJwt = {
      sub: usuario.id,
      usuario: usuario.usuario,
      rol: usuario.rol,
    };

    return {
      access_token: await this.jwtService.signAsync(payload),
      token_type: 'Bearer',
      expira_en: this.configService.get<string>('JWT_EXPIRES_IN', '8h'),
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        usuario: usuario.usuario,
        correo: usuario.correo,
        rol: usuario.rol,
      },
    };
  }

  /**
   * Valida un token JWT y devuelve el usuario al que pertenece. Comprueba en
   * la base de datos que el usuario siga existiendo y activo, para que
   * desactivar una cuenta corte su acceso de inmediato aunque el token no haya
   * expirado. El rol se toma de la base de datos, no del token, por si cambió.
   *
   * Lo usan el guard HTTP (JwtAuthGuard) y el canal WebSocket (/tiempo-real),
   * así ambos aplican exactamente la misma regla.
   */
  async validarToken(token: string | undefined): Promise<UsuarioAutenticado> {
    if (!token) {
      throw new UnauthorizedException('Debes iniciar sesión para continuar');
    }

    let payload: PayloadJwt;
    try {
      payload = await this.jwtService.verifyAsync<PayloadJwt>(token);
    } catch {
      throw new UnauthorizedException('El token es inválido o expiró');
    }

    const usuario = await this.usuarioService
      .obtenerPorId(payload.sub)
      .catch(() => null);

    if (!usuario || !usuario.activo) {
      throw new UnauthorizedException('El usuario no existe o está inactivo');
    }

    return { id: usuario.id, usuario: usuario.usuario, rol: usuario.rol };
  }

  async perfil(actual: UsuarioAutenticado): Promise<Usuario> {
    return await this.usuarioService.obtenerPorId(actual.id);
  }

  async cambiarPassword(
    actual: UsuarioAutenticado,
    cambiarPasswordDto: CambiarPasswordDto,
  ): Promise<void> {
    const usuario = await this.usuarioService.obtenerConPassword(actual.id);

    const coincide = await this.usuarioService.compararPassword(
      cambiarPasswordDto.password_actual,
      usuario.password,
    );

    if (!coincide) {
      throw new BadRequestException('La contraseña actual no es correcta');
    }

    if (
      cambiarPasswordDto.password_actual === cambiarPasswordDto.password_nueva
    ) {
      throw new BadRequestException(
        'La contraseña nueva debe ser distinta de la actual',
      );
    }

    await this.usuarioService.cambiarPassword(
      actual.id,
      cambiarPasswordDto.password_nueva,
    );
  }
}
