import { validarEntorno } from '../../../src/config/env.validation';

describe('validarEntorno', () => {
  const base = {
    DB_HOST: 'localhost',
    DB_PORT: '3306',
    DB_USERNAME: 'root',
    DB_PASSWORD: '',
    DB_DATABASE: 'hotel_boutique',
    JWT_SECRET: 'x'.repeat(32),
  };

  it('aplica valores por defecto y convierte tipos', () => {
    const variables = validarEntorno({
      ...base,
      PORT: '',
      DB_SYNCHRONIZE: 'TRUE',
    });

    expect(variables.PORT).toBe(3000);
    expect(variables.DB_PORT).toBe(3306);
    expect(variables.DB_SYNCHRONIZE).toBe(true);
    expect(variables.DB_LOGGING).toBe(false);
    expect(variables.JWT_EXPIRES_IN).toBe('8h');
    expect(variables.BCRYPT_SALT_ROUNDS).toBe(10);
    expect(variables.CORS_MAX_AGE).toBe(600);
    expect(variables.THROTTLE_TTL).toBe(60000);
    expect(variables.THROTTLE_LIMIT).toBe(100);
    expect(variables.THROTTLE_LOGIN_LIMIT).toBe(5);
    expect(variables.THROTTLE_ESCRITURA_LIMIT).toBe(30);
    expect(variables.SWAGGER_ENABLED).toBe(true);
    expect(variables.ALERTA_CONSUMO_UMBRAL).toBe(200000);
    expect(variables.MAIL_ENABLED).toBe(false);
    expect(variables.MAIL_HOST).toBe('smtp.gmail.com');
    expect(variables.MAIL_PORT).toBe(465);
    expect(variables.MAIL_SECURE).toBe(true);
  });

  it('convierte la configuración SMTP a sus tipos correspondientes', () => {
    const variables = validarEntorno({
      ...base,
      MAIL_ENABLED: 'true',
      MAIL_PORT: '465',
      MAIL_SECURE: 'true',
    });

    expect(variables.MAIL_ENABLED).toBe(true);
    expect(variables.MAIL_PORT).toBe(465);
    expect(variables.MAIL_SECURE).toBe(true);
  });

  it.each([
    ['CORS_MAX_AGE', '-1'],
    ['CORS_MAX_AGE', '1.5'],
    ['CORS_MAX_AGE', 'no-numérico'],
    ['CORS_MAX_AGE', ''],
    ['THROTTLE_TTL', '0'],
    ['THROTTLE_TTL', '-1'],
    ['THROTTLE_TTL', '1.5'],
    ['THROTTLE_TTL', ''],
    ['THROTTLE_LIMIT', '0'],
    ['THROTTLE_LOGIN_LIMIT', '-1'],
    ['THROTTLE_ESCRITURA_LIMIT', '2.5'],
    ['THROTTLE_ESCRITURA_LIMIT', 'no-numérico'],
  ])('rechaza %s=%s', (variable, valor) => {
    expect(() => validarEntorno({ ...base, [variable]: valor })).toThrow(
      new RegExp(variable),
    );
  });

  it('rechaza el comodín CORS en producción, también dentro de una lista', () => {
    expect(() =>
      validarEntorno({
        ...base,
        NODE_ENV: 'production',
        CORS_ORIGIN: 'https://app.example.com, *',
      }),
    ).toThrow(/CORS_ORIGIN.*comodín.*producción/);
  });

  it('permite orígenes explícitos en producción', () => {
    expect(
      validarEntorno({
        ...base,
        NODE_ENV: 'production',
        CORS_ORIGIN: 'https://app.example.com',
      }).CORS_ORIGIN,
    ).toBe('https://app.example.com');
  });

  it('falla si falta una variable obligatoria', () => {
    expect(() => validarEntorno({ ...base, DB_HOST: undefined })).toThrow(
      /DB_HOST/,
    );
  });

  it('exige un JWT_SECRET de al menos 32 caracteres', () => {
    expect(() => validarEntorno({ ...base, JWT_SECRET: 'corto' })).toThrow(
      /JWT_SECRET/,
    );
  });

  describe('TZ', () => {
    const original = process.env.TZ;
    afterEach(() => {
      if (original === undefined) delete process.env.TZ;
      else process.env.TZ = original;
    });

    it('aplica la zona horaria del hotel', () => {
      validarEntorno({ ...base, TZ: 'Asia/Tokyo' });

      // Jest aísla process.env, así que aquí solo se comprueba la asignación;
      // el efecto sobre Date se verifica ejecutando la API con Node.
      expect(process.env.TZ).toBe('Asia/Tokyo');
    });

    it('rechaza una zona horaria inválida', () => {
      expect(() => validarEntorno({ ...base, TZ: 'Bogota' })).toThrow(/TZ/);
    });
  });

  it('valida el umbral de alertas de consumo', () => {
    expect(
      validarEntorno({ ...base, ALERTA_CONSUMO_UMBRAL: '150000' })
        .ALERTA_CONSUMO_UMBRAL,
    ).toBe(150000);
    expect(() =>
      validarEntorno({ ...base, ALERTA_CONSUMO_UMBRAL: '-1' }),
    ).toThrow(/ALERTA_CONSUMO_UMBRAL/);
  });

  it('valida las variables de despliegue (proxy y SSL de la base)', () => {
    const porDefecto = validarEntorno(base);
    expect(porDefecto.TRUST_PROXY).toBe(0);
    expect(porDefecto.DB_SSL).toBe(false);
    expect(porDefecto.DB_SSL_REJECT_UNAUTHORIZED).toBe(true);

    const render = validarEntorno({
      ...base,
      TRUST_PROXY: '1',
      DB_SSL: 'true',
      DB_SSL_REJECT_UNAUTHORIZED: 'false',
    });
    expect(render.TRUST_PROXY).toBe(1);
    expect(render.DB_SSL).toBe(true);
    expect(render.DB_SSL_REJECT_UNAUTHORIZED).toBe(false);

    expect(() => validarEntorno({ ...base, TRUST_PROXY: '-1' })).toThrow(
      /TRUST_PROXY/,
    );
  });
});
