import {
  CanActivate,
  Controller,
  ExecutionContext,
  Get,
  Injectable,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import request from 'supertest';
import { App } from 'supertest/types';
import { AuthController } from '../../src/auth/auth.controller';
import { AuthService } from '../../src/auth/auth.service';
import { appModule } from '../../src/config/config.module';
import { EstadiaController } from '../../src/estadia/estadia.controller';
import { EstadiaService } from '../../src/estadia/estadia.service';
import { MailService } from '../../src/mail/mail.service';
import { RateLimitModule } from '../../src/rate-limit/rate-limit.module';

const testConfig = new ConfigService({
  THROTTLE_TTL: 2000,
  THROTTLE_LIMIT: 100,
  THROTTLE_LOGIN_LIMIT: 5,
  THROTTLE_ESCRITURA_LIMIT: 30,
});

const authServiceMock = {
  login: jest.fn(({ password }: { password: string }) =>
    password === 'correcta'
      ? Promise.resolve({ access_token: 'test-token' })
      : Promise.reject(new UnauthorizedException('Credenciales incorrectas')),
  ),
};

const estadiaServiceMock = {
  crear: jest.fn().mockResolvedValue({ id: 1 }),
  checkOut: jest.fn().mockResolvedValue({ id: 1 }),
  cancelar: jest.fn().mockResolvedValue({ id: 1 }),
};

// EstadiaController envía correos desde RF-03 y RF-04; aquí no interesan.
const sinCorreo = {
  enviado: false,
  motivo: 'Correo deshabilitado en la prueba',
};
const mailServiceMock = {
  enviarConfirmacionReserva: jest.fn().mockResolvedValue(sinCorreo),
  enviarCancelacionReserva: jest.fn().mockResolvedValue(sinCorreo),
  enviarComprobanteCheckout: jest.fn().mockResolvedValue(sinCorreo),
};

@Injectable()
class TestTokenGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();

    if (req.headers.authorization !== 'Bearer test-token') {
      throw new UnauthorizedException();
    }

    return true;
  }
}

@Controller()
class RateLimitTestController {
  readonly consultarHabitaciones = jest.fn(() => [{ id: 1 }]);
  readonly consultaGeneral = jest.fn(() => ({ ok: true }));

  @Get('habitaciones')
  @UseGuards(TestTokenGuard)
  habitaciones() {
    return this.consultarHabitaciones();
  }

  @Get('general')
  general() {
    return this.consultaGeneral();
  }
}

describe('RateLimit (e2e aislado)', () => {
  let app: INestApplication<App>;
  let controller: RateLimitTestController;

  beforeEach(async () => {
    const moduleBuilder = Test.createTestingModule({
      imports: [appModule, RateLimitModule],
      controllers: [RateLimitTestController, AuthController, EstadiaController],
      providers: [
        TestTokenGuard,
        { provide: AuthService, useValue: authServiceMock },
        { provide: EstadiaService, useValue: estadiaServiceMock },
        { provide: MailService, useValue: mailServiceMock },
      ],
    });
    moduleBuilder.overrideProvider(ConfigService).useValue(testConfig);
    authServiceMock.login.mockClear();
    estadiaServiceMock.crear.mockClear();
    estadiaServiceMock.checkOut.mockClear();
    estadiaServiceMock.cancelar.mockClear();
    const moduleFixture: TestingModule = await moduleBuilder.compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    controller = app.get(RateLimitTestController);
  });

  afterEach(async () => {
    await app.close();
  });

  it('procesa cinco intentos y bloquea el sexto antes de validar credenciales', async () => {
    for (let intento = 0; intento < 5; intento += 1) {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ password: intento % 2 === 0 ? 'correcta' : 'incorrecta' })
        .expect(intento % 2 === 0 ? 200 : 401);
    }

    const respuesta = await request(app.getHttpServer())
      .post('/auth/login')
      .expect(429);

    expect(respuesta.body).toEqual({
      statusCode: 429,
      message: expect.stringMatching(
        /^Demasiadas solicitudes, intenta de nuevo en \d+ segundos$/,
      ),
      error: 'Too Many Requests',
    });
    const retryAfter = Number(respuesta.headers['retry-after']);
    expect(retryAfter).toBeGreaterThan(0);
    expect(respuesta.body.message).toContain(`${retryAfter} segundos`);
    expect(authServiceMock.login).toHaveBeenCalledTimes(5);
  });

  it('permite habitaciones con token válido al agotar el límite de login', async () => {
    for (let intento = 0; intento < 5; intento += 1) {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ password: 'correcta' })
        .expect(200);
    }
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ password: 'correcta' })
      .expect(429);

    await request(app.getHttpServer())
      .get('/habitaciones')
      .set('Authorization', 'Bearer test-token')
      .expect(200);

    expect(controller.consultarHabitaciones).toHaveBeenCalledTimes(1);
  });

  it('permite login nuevamente al vencer la ventana', async () => {
    expect(app.get(ConfigService).get<number>('THROTTLE_TTL')).toBe(2000);

    for (let intento = 0; intento < 5; intento += 1) {
      const respuesta = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ password: 'correcta' })
        .then((response) => response);

      expect(respuesta.status).toBe(200);
    }
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ password: 'correcta' })
      .expect(429);

    await new Promise((resolve) => setTimeout(resolve, 2500));

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ password: 'correcta' })
      .expect(200);
    expect(authServiceMock.login).toHaveBeenCalledTimes(6);
  });

  it('limita las rutas generales a cien solicitudes por ventana', async () => {
    for (let intento = 0; intento < 100; intento += 1) {
      await request(app.getHttpServer()).get('/general').expect(200);
    }

    await request(app.getHttpServer())
      .get('/general')
      .expect(429)
      .expect('Retry-After', /^\d+$/);

    expect(controller.consultaGeneral).toHaveBeenCalledTimes(100);
  });

  it.each([
    ['/estadias', 'crear', 201],
    ['/estadias/1/check-out', 'checkOut', 200],
    ['/estadias/1/cancelar', 'cancelar', 200],
  ] as const)(
    'limita %s a treinta operaciones sin ejecutar la bloqueada',
    async (ruta, operacion, status) => {
      for (let intento = 0; intento < 30; intento += 1) {
        await request(app.getHttpServer()).post(ruta).expect(status);
      }

      await request(app.getHttpServer()).post(ruta).expect(429);
      expect(estadiaServiceMock[operacion]).toHaveBeenCalledTimes(30);
    },
  );

  it('mantiene independientes los límites de cada operación crítica', async () => {
    for (let intento = 0; intento < 30; intento += 1) {
      await request(app.getHttpServer()).post('/estadias').expect(201);
    }
    await request(app.getHttpServer()).post('/estadias').expect(429);

    await request(app.getHttpServer())
      .post('/estadias/1/check-out')
      .expect(200);
    await request(app.getHttpServer()).post('/estadias/1/cancelar').expect(200);

    expect(estadiaServiceMock.checkOut).toHaveBeenCalledTimes(1);
    expect(estadiaServiceMock.cancelar).toHaveBeenCalledTimes(1);
  });
});
