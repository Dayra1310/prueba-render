import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { compile } from 'handlebars';
import type { Transporter } from 'nodemailer';
import type { EstadiaConCalculos } from '../estadia/estadia.service';
import type { CuentaHuesped } from '../consumo/consumo.service';
import type { Huesped } from '../huesped/entities/huesped.entity';

export interface ResultadoNotificacion {
  enviado: boolean;
  motivo?: string;
}

type TipoCorreoReserva = 'confirmacion' | 'cancelacion';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    @Inject('MAIL_TRANSPORTER')
    private readonly transporter: Transporter,
    private readonly configService: ConfigService,
  ) {}

  enviarConfirmacionReserva(
    estadia: EstadiaConCalculos,
  ): Promise<ResultadoNotificacion> {
    return this.enviarCorreoReserva(estadia, 'confirmacion');
  }

  enviarCancelacionReserva(
    estadia: EstadiaConCalculos,
  ): Promise<ResultadoNotificacion> {
    return this.enviarCorreoReserva(estadia, 'cancelacion');
  }

  /**
   * RF-04: envía el comprobante de check-out con la cuenta final de la
   * estadía. Nunca lanza excepciones: cualquier problema se informa en el
   * resultado y se registra en el log, para no afectar el check-out.
   */
  async enviarComprobanteCheckout(
    cuenta: CuentaHuesped,
    huesped: Huesped,
  ): Promise<ResultadoNotificacion> {
    try {
      const destinatario = huesped?.correo?.trim();

      if (!destinatario) {
        return this.noEnviado(
          cuenta,
          'El huésped no tiene un correo electrónico registrado.',
        );
      }

      if (!this.configService.get<boolean>('MAIL_ENABLED', false)) {
        return this.noEnviado(
          cuenta,
          'El envío de correos está deshabilitado en esta instalación.',
        );
      }

      const usuario = this.configService.get<string>('MAIL_USER')?.trim();
      const contrasena =
        this.configService.get<string>('MAIL_PASS') ||
        this.configService.get<string>('MAIL_PASSWORD');
      const remitente =
        this.configService.get<string>('MAIL_FROM')?.trim() || usuario;

      if (!usuario || !contrasena || !remitente) {
        return this.noEnviado(
          cuenta,
          'Falta configurar MAIL_USER, MAIL_PASS y MAIL_FROM para el envío SMTP.',
        );
      }

      const contenido = await this.crearContenidoComprobante(cuenta, huesped);

      await this.transporter.sendMail({
        from: remitente,
        to: destinatario,
        subject: contenido.asunto,
        text: contenido.texto,
        html: contenido.html,
      });

      return { enviado: true };
    } catch (error) {
      this.logger.error(
        `No se pudo enviar el comprobante de check-out de la estadía ${cuenta?.estadia_id}`,
        error instanceof Error ? error.stack : String(error),
      );

      return {
        enviado: false,
        motivo:
          'No se pudo enviar el correo al servidor SMTP; revisa su configuración y disponibilidad.',
      };
    }
  }

  private noEnviado(
    cuenta: CuentaHuesped,
    motivo: string,
  ): ResultadoNotificacion {
    this.logger.warn(
      `Comprobante de check-out de la estadía ${cuenta?.estadia_id} no enviado: ${motivo}`,
    );
    return { enviado: false, motivo };
  }

  private async crearContenidoComprobante(
    cuenta: CuentaHuesped,
    huesped: Huesped,
  ): Promise<{ asunto: string; texto: string; html: string }> {
    const plantilla = await this.cargarPlantilla('comprobante-checkout.hbs');

    const consumos = cuenta.consumos.map((consumo) => ({
      descripcion: consumo.descripcion,
      cantidad: consumo.cantidad,
      precioUnitario: this.formatearDinero(consumo.precio),
      total: this.formatearDinero(consumo.total),
    }));

    const datos = {
      titulo: 'Comprobante de check-out',
      huesped: `${huesped.nombre} ${huesped.apellido}`,
      documento: huesped.documento,
      codigo: cuenta.estadia_id,
      habitacion: cuenta.habitacion_numero,
      tipoHabitacion: cuenta.tipo_habitacion || 'No especificado',
      fechaEntrada: this.formatearFecha(cuenta.fecha_entrada),
      fechaSalida: this.formatearFecha(cuenta.fecha_salida),
      noches: cuenta.noches,
      tarifa: this.formatearDinero(cuenta.precio_noche_aplicado),
      subtotal: this.formatearDinero(cuenta.subtotal_estadia),
      consumos,
      tieneConsumos: consumos.length > 0,
      totalConsumos: this.formatearDinero(cuenta.total_consumos),
      totalCuenta: this.formatearDinero(cuenta.total_acumulado),
      fechaHoraSalida: this.formatearFechaHoraBogota(cuenta.fecha_checkout),
    };

    const lineasConsumos = datos.tieneConsumos
      ? consumos.map(
          (c) =>
            `- ${c.descripcion} x${c.cantidad} (${c.precioUnitario} c/u): ${c.total}`,
        )
      : ['Sin consumos registrados'];

    return {
      asunto: `Comprobante de check-out - estadía #${cuenta.estadia_id} - BlueHorizon Resort`,
      texto: [
        `BlueHorizon Resort - ${datos.titulo}`,
        `Huésped: ${datos.huesped} (documento ${datos.documento})`,
        `Código de estadía: #${datos.codigo}`,
        `Habitación: ${datos.habitacion} - ${datos.tipoHabitacion}`,
        `Entrada: ${datos.fechaEntrada}`,
        `Salida: ${datos.fechaSalida}`,
        `Noches cobradas: ${datos.noches}`,
        `Tarifa por noche: ${datos.tarifa}`,
        `Subtotal del alojamiento: ${datos.subtotal}`,
        'Consumos:',
        ...lineasConsumos,
        `Total de consumos: ${datos.totalConsumos}`,
        `Total de la cuenta: ${datos.totalCuenta}`,
        `Fecha y hora de salida: ${datos.fechaHoraSalida}`,
      ].join('\n'),
      html: compile(plantilla)(datos),
    };
  }

  private formatearFechaHoraBogota(fecha: Date | string | null): string {
    if (!fecha) {
      return 'No registrada';
    }

    const valor = new Date(fecha);
    if (Number.isNaN(valor.getTime())) {
      return 'No registrada';
    }

    return new Intl.DateTimeFormat('es-CO', {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: 'America/Bogota',
    }).format(valor);
  }

  private async enviarCorreoReserva(
    estadia: EstadiaConCalculos,
    tipo: TipoCorreoReserva,
  ): Promise<ResultadoNotificacion> {
    const destinatario = estadia.huesped.correo?.trim();

    if (!destinatario) {
      return {
        enviado: false,
        motivo: 'El huésped no tiene un correo electrónico registrado.',
      };
    }

    if (!this.configService.get<boolean>('MAIL_ENABLED', false)) {
      return {
        enviado: false,
        motivo: 'El envío de correos está deshabilitado en esta instalación.',
      };
    }

    const usuario = this.configService.get<string>('MAIL_USER')?.trim();
    const contrasena =
      this.configService.get<string>('MAIL_PASS') ||
      this.configService.get<string>('MAIL_PASSWORD');
    const remitente =
      this.configService.get<string>('MAIL_FROM')?.trim() || usuario;

    if (!usuario || !contrasena || !remitente) {
      return {
        enviado: false,
        motivo:
          'Falta configurar MAIL_USER, MAIL_PASS y MAIL_FROM para el envío SMTP.',
      };
    }

    try {
      const contenido = await this.crearContenido(estadia, tipo);

      await this.transporter.sendMail({
        from: remitente,
        to: destinatario,
        subject: contenido.asunto,
        text: contenido.texto,
        html: contenido.html,
      });

      return { enviado: true };
    } catch (error) {
      this.logger.error(
        `No se pudo enviar el correo de ${tipo} de la estadía ${estadia.id}`,
        error instanceof Error ? error.stack : String(error),
      );

      return {
        enviado: false,
        motivo:
          'No se pudo enviar el correo al servidor SMTP; revisa su configuración y disponibilidad.',
      };
    }
  }

  private async crearContenido(
    estadia: EstadiaConCalculos,
    tipo: TipoCorreoReserva,
  ): Promise<{ asunto: string; texto: string; html: string }> {
    const cancelacion = tipo === 'cancelacion';
    const plantilla = await this.cargarPlantilla(
      cancelacion ? 'cancelacion-reserva.hbs' : 'confirmacion-reserva.hbs',
    );
    const datos = this.datosPlantilla(estadia, cancelacion);

    return {
      asunto: cancelacion
        ? `Reserva #${estadia.id} cancelada - BlueHorizon Resort`
        : `Confirmación de reserva #${estadia.id} - BlueHorizon Resort`,
      texto: [
        `BlueHorizon Resort - ${datos.titulo}`,
        `Huésped: ${datos.huesped}`,
        `Código de reserva: #${estadia.id}`,
        `Habitación: ${datos.habitacion} - ${datos.tipoHabitacion}`,
        `Entrada: ${datos.fechaEntrada}`,
        `Salida: ${datos.fechaSalida}`,
        `Noches: ${datos.noches}`,
        `Tarifa por noche: ${datos.tarifa}`,
        `Subtotal del alojamiento: ${datos.subtotal}`,
        datos.detalle,
      ].join('\n'),
      html: compile(plantilla)(datos),
    };
  }

  private datosPlantilla(estadia: EstadiaConCalculos, cancelacion: boolean) {
    const condiciones =
      'La reserva se puede cancelar mientras esté activa y no tenga consumos registrados. Si ya hay consumos, la salida se debe procesar con check-out. El check-out no puede efectuarse antes de la fecha de entrada; si la salida es anticipada, se ajusta la fecha y se cobra como mínimo una noche.';

    return {
      titulo: cancelacion ? 'Reserva cancelada' : 'Confirmación de tu reserva',
      huesped: `${estadia.huesped.nombre} ${estadia.huesped.apellido}`,
      codigo: estadia.id,
      habitacion: estadia.habitacion.numero,
      tipoHabitacion:
        estadia.habitacion.tipo_habitacion?.nombre ?? 'No especificado',
      fechaEntrada: this.formatearFecha(estadia.fecha_entrada),
      fechaSalida: this.formatearFecha(estadia.fecha_salida),
      noches: estadia.noches,
      tarifa: this.formatearDinero(estadia.precio_noche_aplicado),
      subtotal: this.formatearDinero(estadia.subtotal),
      detalle: cancelacion
        ? 'La reserva indicada fue anulada. Conserva este mensaje como constancia de la cancelación.'
        : `Condiciones: ${condiciones}`,
      esCancelacion: cancelacion,
    };
  }

  private async cargarPlantilla(nombre: string): Promise<string> {
    const rutas = [
      join(__dirname, 'template', nombre),
      join(process.cwd(), 'src', 'mail', 'template', nombre),
    ];

    for (const ruta of rutas) {
      try {
        return await readFile(ruta, 'utf8');
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
          throw error;
        }
      }
    }

    throw new Error(`No se encontró la plantilla de correo ${nombre}.`);
  }

  private formatearFecha(fecha: string): string {
    const [anio, mes, dia] = fecha.slice(0, 10).split('-').map(Number);
    return new Intl.DateTimeFormat('es-CO', {
      dateStyle: 'long',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(anio, mes - 1, dia, 12)));
  }

  private formatearDinero(valor: number): string {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 2,
    }).format(Number(valor));
  }
}
