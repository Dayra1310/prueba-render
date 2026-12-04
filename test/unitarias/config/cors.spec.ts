import cors from 'cors';
import express from 'express';
import request from 'supertest';
import {
  crearOpcionesCors,
  origenCorsAutorizado,
  origenesPermitidos,
  validarOrigenSolicitudSocket,
} from '../../../src/config/cors';

describe('origenesPermitidos', () => {
  it('* permite cualquier origen', () => {
    expect(origenesPermitidos('*')).toBe(true);
    expect(origenesPermitidos(' * ')).toBe(true);
  });

  it('convierte la lista separada por comas, sin espacios ni vacíos', () => {
    expect(
      origenesPermitidos('http://localhost:4200, https://recepcion.hotel.com,'),
    ).toEqual(['http://localhost:4200', 'https://recepcion.hotel.com']);
  });

  it('compara orígenes completos, sin permitir coincidencias parciales', () => {
    const autorizados = origenesPermitidos('https://recepcion.hotel.com');

    expect(origenCorsAutorizado('https://recepcion.hotel.com', autorizados))
      .toBe(true);
    expect(
      origenCorsAutorizado(
        'https://recepcion.hotel.com.atacante.test',
        autorizados,
      ),
    ).toBe(false);
  });
});

describe('opciones CORS HTTP', () => {
  const app = express();
  app.use(
    cors(
      crearOpcionesCors(
        origenesPermitidos(
          'http://localhost:4200, https://recepcion.hotel.com',
        ),
        600,
      ),
    ),
  );
  app.get('/recurso', (_request, response) => response.status(204).end());

  it('permite el origen exacto y no agrega ACAO a un origen rechazado', async () => {
    const permitido = await request(app)
      .get('/recurso')
      .set('Origin', 'https://recepcion.hotel.com')
      .expect(204);
    expect(permitido.headers['access-control-allow-origin']).toBe(
      'https://recepcion.hotel.com',
    );

    const rechazado = await request(app)
      .get('/recurso')
      .set('Origin', 'https://recepcion.hotel.com.evil')
      .expect(204);
    expect(rechazado.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('responde al preflight con los métodos, cabeceras y caché configurados', async () => {
    const respuesta = await request(app)
      .options('/recurso')
      .set('Origin', 'http://localhost:4200')
      .set('Access-Control-Request-Method', 'PATCH')
      .set('Access-Control-Request-Headers', 'authorization,content-type')
      .expect(204);

    expect(respuesta.headers['access-control-allow-methods']).toBe(
      'GET,POST,PATCH,DELETE,OPTIONS',
    );
    expect(respuesta.headers['access-control-allow-headers']).toBe(
      'Content-Type,Authorization',
    );
    expect(respuesta.headers['access-control-expose-headers']).toBe(
      'Retry-After',
    );
    expect(respuesta.headers['access-control-max-age']).toBe('600');
  });

  it('mantiene solicitudes HTTP sin Origin', async () => {
    await request(app).get('/recurso').expect(204);
  });
});

describe('validarOrigenSolicitudSocket', () => {
  it('rechaza orígenes ajenos y permite el origen exacto o sin Origin', async () => {
    const validar = validarOrigenSolicitudSocket(
      origenesPermitidos('https://recepcion.hotel.com'),
    );
    const permitir = (origen?: string) =>
      new Promise<boolean>((resolve, reject) => {
        validar({ headers: { origin: origen } }, (error, permitido) => {
          if (error) reject(error);
          else resolve(permitido);
        });
      });

    await expect(permitir('https://recepcion.hotel.com')).resolves.toBe(true);
    await expect(permitir('https://recepcion.hotel.com.evil')).resolves.toBe(
      false,
    );
    await expect(permitir()).resolves.toBe(true);
  });
});
