import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { Usuario } from './entities/usuario.entity';
import { CreateUsuarioDto } from './dto/create-usuario.dto';
import { UpdateUsuarioDto } from './dto/update-usuario.dto';
import { Rol } from './enums/rol.enum';
import { UsuarioAutenticado } from '../auth/interfaces/usuario-autenticado.interface';
import {
  EVENTO_USUARIO_ACCESO_CAMBIADO,
  MotivoCambioAcceso,
  UsuarioAccesoCambiadoEvento,
} from './eventos/usuario-acceso-cambiado.evento';

@Injectable()
export class UsuarioService implements OnApplicationBootstrap {
  private readonly logger = new Logger(UsuarioService.name);

  constructor(
    @InjectRepository(Usuario)
    private readonly repositorioUsuario: Repository<Usuario>,

    private readonly configService: ConfigService,

    private readonly eventEmitter: EventEmitter2,
  ) {}

  /** Crea el administrador inicial definido en el .env si no hay usuarios. */
  async onApplicationBootstrap(): Promise<void> {
    const usuario = this.configService.get<string>('ADMIN_USUARIO');
    const correo = this.configService.get<string>('ADMIN_CORREO');
    const password = this.configService.get<string>('ADMIN_PASSWORD');

    if (!usuario || !correo || !password) {
      return;
    }

    let cantidad: number;
    try {
      cantidad = await this.repositorioUsuario.count();
    } catch (error) {
      if ((error as { code?: string }).code === 'ER_NO_SUCH_TABLE') {
        throw new Error(
          'No existe la tabla "usuario". Ejecuta database/migraciones/001_autenticacion_y_checkout.sql o activa DB_SYNCHRONIZE=true.',
        );
      }
      throw error;
    }

    if (cantidad > 0) {
      return;
    }

    await this.repositorioUsuario.save(
      this.repositorioUsuario.create({
        nombre: 'Administrador',
        usuario,
        correo,
        password: await this.hashPassword(password),
        rol: Rol.ADMIN,
      }),
    );

    this.logger.warn(
      `Se creó el administrador inicial "${usuario}". Cambia su contraseña después del primer inicio de sesión.`,
    );
  }

  async hashPassword(password: string): Promise<string> {
    const rondas = this.configService.get<number>('BCRYPT_SALT_ROUNDS', 10);
    return await bcrypt.hash(password, rondas);
  }

  async compararPassword(password: string, hash: string): Promise<boolean> {
    return await bcrypt.compare(password, hash);
  }

  private async validarUnicos(
    datos: { usuario?: string; correo?: string },
    idExcluir?: number,
  ): Promise<void> {
    if (datos.usuario) {
      const existente = await this.repositorioUsuario.findOne({
        where: { usuario: datos.usuario },
      });

      if (existente && existente.id !== idExcluir) {
        throw new ConflictException(
          `Ya existe un usuario con el nombre de usuario ${datos.usuario}`,
        );
      }
    }

    if (datos.correo) {
      const existente = await this.repositorioUsuario.findOne({
        where: { correo: datos.correo },
      });

      if (existente && existente.id !== idExcluir) {
        throw new ConflictException(
          `Ya existe un usuario con el correo ${datos.correo}`,
        );
      }
    }
  }

  async crear(crearUsuarioDto: CreateUsuarioDto): Promise<Usuario> {
    await this.validarUnicos(crearUsuarioDto);

    const usuario = this.repositorioUsuario.create({
      ...crearUsuarioDto,
      password: await this.hashPassword(crearUsuarioDto.password),
      rol: crearUsuarioDto.rol ?? Rol.RECEPCIONISTA,
    });

    const guardado = await this.repositorioUsuario.save(usuario);

    // Se vuelve a consultar para no devolver el hash de la contraseña.
    return await this.obtenerPorId(guardado.id);
  }

  async obtenerTodos(): Promise<Usuario[]> {
    return await this.repositorioUsuario.find({
      order: { id: 'ASC' },
    });
  }

  async obtenerPorId(id: number): Promise<Usuario> {
    const usuario = await this.repositorioUsuario.findOne({
      where: { id },
    });

    if (!usuario) {
      throw new NotFoundException(`No existe el usuario con ID ${id}`);
    }

    return usuario;
  }

  /** Busca por nombre de usuario o correo incluyendo el hash, solo para el login. */
  async buscarParaLogin(identificador: string): Promise<Usuario | null> {
    return await this.repositorioUsuario
      .createQueryBuilder('usuario')
      .addSelect('usuario.password')
      .where('usuario.usuario = :identificador', { identificador })
      .orWhere('usuario.correo = :identificador', { identificador })
      .getOne();
  }

  async obtenerConPassword(id: number): Promise<Usuario> {
    const usuario = await this.repositorioUsuario
      .createQueryBuilder('usuario')
      .addSelect('usuario.password')
      .where('usuario.id = :id', { id })
      .getOne();

    if (!usuario) {
      throw new NotFoundException(`No existe el usuario con ID ${id}`);
    }

    return usuario;
  }

  async actualizar(
    id: number,
    actualizarUsuarioDto: UpdateUsuarioDto,
    actual: UsuarioAutenticado,
  ): Promise<Usuario> {
    const usuario = await this.obtenerPorId(id);
    const estabaActivo = usuario.activo;
    const rolAnterior = usuario.rol;

    // Evita que un administrador se bloquee a sí mismo.
    if (id === actual.id) {
      if (actualizarUsuarioDto.activo === false) {
        throw new ConflictException('No puedes desactivar tu propia cuenta');
      }
      if (
        actualizarUsuarioDto.rol !== undefined &&
        actualizarUsuarioDto.rol !== Rol.ADMIN
      ) {
        throw new ConflictException('No puedes quitarte el rol ADMIN');
      }
    }

    await this.validarUnicos(actualizarUsuarioDto, id);

    const { password, ...resto } = actualizarUsuarioDto;
    Object.assign(usuario, resto);

    if (password) {
      usuario.password = await this.hashPassword(password);
    }

    await this.repositorioUsuario.save(usuario);

    // Si el cambio invalida las sesiones abiertas (cuenta desactivada o rol
    // distinto), se avisa para cerrar sus conexiones en tiempo real.
    const motivo =
      estabaActivo && usuario.activo === false
        ? MotivoCambioAcceso.DESACTIVADO
        : usuario.rol !== rolAnterior
          ? MotivoCambioAcceso.ROL_CAMBIADO
          : null;

    if (motivo) {
      this.eventEmitter.emit(
        EVENTO_USUARIO_ACCESO_CAMBIADO,
        new UsuarioAccesoCambiadoEvento(id, motivo),
      );
    }

    return await this.obtenerPorId(id);
  }

  async cambiarPassword(id: number, passwordNueva: string): Promise<void> {
    await this.repositorioUsuario.update(id, {
      password: await this.hashPassword(passwordNueva),
    });
  }

  /** Los usuarios no se borran para conservar la trazabilidad: se desactivan. */
  async desactivar(id: number, actual: UsuarioAutenticado): Promise<Usuario> {
    return await this.actualizar(id, { activo: false }, actual);
  }
}
