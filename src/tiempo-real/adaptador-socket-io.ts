import { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { Server, ServerOptions } from 'socket.io';

/**
 * Adaptador de Socket.IO que aplica a los WebSockets los mismos orígenes
 * permitidos que las rutas HTTP (CORS_ORIGIN). Socket.IO 4 bloquea por defecto
 * las conexiones de otros orígenes, así que sin esto un frontend en otro
 * puerto no podría conectarse.
 */
export class AdaptadorSocketIo extends IoAdapter {
  constructor(
    aplicacion: INestApplicationContext,
    private readonly origenes: true | string[],
  ) {
    super(aplicacion);
  }

  createIOServer(puerto: number, opciones?: ServerOptions): Server {
    return super.createIOServer(puerto, {
      ...opciones,
      cors: { origin: this.origenes, methods: ['GET', 'POST'] },
    }) as Server;
  }
}
