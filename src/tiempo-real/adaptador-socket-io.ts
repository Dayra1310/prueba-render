import { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { Server, ServerOptions } from 'socket.io';
import type { OrigenesCors } from '../config/cors';
import {
  crearOpcionesCors,
  validarOrigenSolicitudSocket,
} from '../config/cors';

/**
 * Adaptador de Socket.IO que aplica a los WebSockets los mismos orígenes
 * permitidos que las rutas HTTP (CORS_ORIGIN). Socket.IO 4 bloquea por defecto
 * las conexiones de otros orígenes, así que sin esto un frontend en otro
 * puerto no podría conectarse.
 */
export class AdaptadorSocketIo extends IoAdapter {
  constructor(
    aplicacion: INestApplicationContext,
    private readonly origenes: OrigenesCors,
    private readonly maxAge: number,
  ) {
    super(aplicacion);
  }

  createIOServer(puerto: number, opciones?: ServerOptions): Server {
    return super.createIOServer(puerto, {
      ...opciones,
      cors: crearOpcionesCors(this.origenes, this.maxAge),
      allowRequest: validarOrigenSolicitudSocket(this.origenes),
    }) as Server;
  }
}
