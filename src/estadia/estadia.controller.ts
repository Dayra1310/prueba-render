import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Optional,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { EstadiaService } from './estadia.service';
import { CreateEstadiaDto } from './dto/create-estadia.dto';
import { UpdateEstadiaDto } from './dto/update-estadia.dto';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { Rol } from '../usuario/enums/rol.enum';
import { UsuarioActual } from '../auth/decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../auth/interfaces/usuario-autenticado.interface';
import { RateLimit } from '../rate-limit/rate-limit-policy.decorator';
import { MailService } from '../mail/mail.service';
import type { ResultadoNotificacion } from '../mail/mail.service';
import { ConsumoService } from '../consumo/consumo.service';
import { EstadoEstadia } from './enums/estado-estadia.enum';

@ApiTags('Estadías')
@ApiBearerAuth()
@Controller('estadias')
export class EstadiaController {
  private readonly logger = new Logger(EstadiaController.name);

  constructor(
    private readonly estadiaService: EstadiaService,
    private readonly mailService: MailService,
    @Optional()
    private readonly consumoService?: ConsumoService,
  ) {}

  @RateLimit('escritura')
  @Post()
  async crear(
    @Body() crearEstadiaDto: CreateEstadiaDto,
    @UsuarioActual() actor: UsuarioAutenticado,
  ) {
    const estadia = await this.estadiaService.crear(crearEstadiaDto, actor);
    const notificacion =
      await this.mailService.enviarConfirmacionReserva(estadia);

    return { ...estadia, notificacion };
  }

  /** Anula una reserva sin consumos y libera la habitación. */
  @RateLimit('escritura')
  @Post(':id/cancelar')
  @HttpCode(HttpStatus.OK)
  async cancelar(
    @Param('id', ParseIntPipe) id: number,
    @UsuarioActual() actor: UsuarioAutenticado,
  ) {
    const estadia = await this.estadiaService.cancelar(id, actor);
    const notificacion =
      await this.mailService.enviarCancelacionReserva(estadia);

    return { ...estadia, notificacion };
  }

  /** Registra la salida del huésped, cierra la cuenta y devuelve la cuenta final. */
  @ApiOperation({
    summary: 'Registrar el check-out de una estadía',
    description:
      'Cierra la cuenta, devuelve la cuenta final y envía al huésped el comprobante de check-out por correo (RF-04). Si el correo no se puede enviar, el check-out igual se completa y `notificacion` indica el motivo.',
  })
  @ApiParam({ name: 'id', description: 'ID de la estadía', example: 1 })
  @ApiOkResponse({
    description:
      'Check-out registrado. Cuenta final con `notificacion: { enviado, motivo? }`.',
  })
  @ApiNotFoundResponse({ description: 'No existe la estadía.' })
  @ApiConflictResponse({
    description: 'La estadía ya está finalizada o cancelada.',
  })
  @ApiTooManyRequestsResponse({
    description: 'Se superó el límite de operaciones de escritura.',
  })
  @RateLimit('escritura')
  @Post(':id/check-out')
  @HttpCode(HttpStatus.OK)
  async checkOut(
    @Param('id', ParseIntPipe) id: number,
    @UsuarioActual() actor: UsuarioAutenticado,
  ) {
    const cuenta = await this.estadiaService.checkOut(id, actor);

    let notificacion: ResultadoNotificacion;
    try {
      const estadia = await this.estadiaService.obtenerPorId(id);
      notificacion = await this.mailService.enviarComprobanteCheckout(
        cuenta,
        estadia.huesped,
      );
    } catch (error) {
      this.logger.error(
        `No se pudo enviar el comprobante de check-out de la estadía ${id}`,
        error instanceof Error ? error.stack : String(error),
      );
      notificacion = {
        enviado: false,
        motivo: 'No se pudo preparar el comprobante de check-out.',
      };
    }

    return { ...cuenta, notificacion };
  }

  /** Reenvía el comprobante de check-out de una estadía finalizada (RF-04). */
  @ApiOperation({
    summary: 'Reenviar el comprobante de check-out',
    description:
      'Vuelve a enviar al huésped el comprobante de una estadía FINALIZADA, con los mismos valores de GET /consumos/cuenta/:estadiaId.',
  })
  @ApiParam({ name: 'id', description: 'ID de la estadía', example: 1 })
  @ApiOkResponse({
    description:
      'Cuenta de la estadía con `notificacion: { enviado, motivo? }`.',
  })
  @ApiNotFoundResponse({ description: 'No existe la estadía.' })
  @ApiConflictResponse({
    description: 'La estadía no está FINALIZADA (aún activa o cancelada).',
  })
  @ApiTooManyRequestsResponse({
    description: 'Se superó el límite de operaciones de escritura.',
  })
  @RateLimit('escritura')
  @Post(':id/comprobante')
  @HttpCode(HttpStatus.OK)
  async reenviarComprobante(@Param('id', ParseIntPipe) id: number) {
    const estadia = await this.estadiaService.obtenerPorId(id);

    if (estadia.estado !== EstadoEstadia.FINALIZADA) {
      throw new ConflictException(
        `La estadía ${id} no ha hecho check-out; solo se puede enviar el comprobante de estadías finalizadas.`,
      );
    }

    if (!this.consumoService) {
      throw new Error('ConsumoService no está disponible en este módulo.');
    }

    const cuenta = await this.consumoService.obtenerCuentaPorEstadia(id);
    const notificacion = await this.mailService.enviarComprobanteCheckout(
      cuenta,
      estadia.huesped,
    );

    return { ...cuenta, notificacion };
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
