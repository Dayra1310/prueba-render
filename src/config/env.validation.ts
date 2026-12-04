import { plainToInstance, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsTimeZone,
  Max,
  MaxLength,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

const aNumero = ({ value }: { value: unknown }) => Number(value);
const aNumeroNoVacio = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? Number.NaN : Number(value);

const aBooleano = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() === 'true' : value;

/**
 * Variables de entorno de la API. Si falta una obligatoria o tiene un valor
 * inválido, la aplicación no arranca y muestra qué variable corregir.
 * Los valores de ejemplo están en `.env.example`.
 */
export class VariablesEntorno {
  // --- Servidor
  @IsOptional()
  @Transform(aNumero)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3000;

  @IsOptional()
  @IsString()
  CORS_ORIGIN: string = '*';

  @IsOptional()
  @Transform(aNumeroNoVacio)
  @IsInt()
  @Min(0)
  CORS_MAX_AGE: number = 600;

  @IsOptional()
  @IsString()
  NODE_ENV?: string;

  // --- Control de peticiones
  @IsOptional()
  @Transform(aNumero)
  @IsInt()
  @Min(1)
  THROTTLE_TTL: number = 60000;

  @IsOptional()
  @Transform(aNumero)
  @IsInt()
  @Min(1)
  THROTTLE_LIMIT: number = 100;

  @IsOptional()
  @Transform(aNumero)
  @IsInt()
  @Min(1)
  THROTTLE_LOGIN_LIMIT: number = 5;

  @IsOptional()
  @Transform(aNumero)
  @IsInt()
  @Min(1)
  THROTTLE_ESCRITURA_LIMIT: number = 30;

  /**
   * Zona horaria del hotel (IANA, p. ej. America/Bogota). Define qué día es
   * "hoy" para el check-out y la fecha por defecto de los consumos, aunque el
   * servidor esté en otra zona. Sin valor se usa la del servidor.
   */
  @IsOptional()
  @IsTimeZone()
  TZ?: string;

  /**
   * Cantidad de proxies delante de la API (Render usa 1). Con 0 se ignora
   * X-Forwarded-For. Hace falta en Render para que el rate limit cuente las
   * peticiones por la IP real de cada cliente y no por la del balanceador.
   */
  @IsOptional()
  @Transform(aNumero)
  @IsInt()
  @Min(0)
  @Max(10)
  TRUST_PROXY: number = 0;

  // --- Base de datos
  @IsString()
  @IsNotEmpty()
  DB_HOST!: string;

  @Transform(aNumero)
  @IsInt()
  @Min(1)
  @Max(65535)
  DB_PORT!: number;

  @IsString()
  @IsNotEmpty()
  DB_USERNAME!: string;

  @IsOptional()
  @IsString()
  DB_PASSWORD: string = '';

  @IsString()
  @IsNotEmpty()
  DB_DATABASE!: string;

  @IsOptional()
  @Transform(aBooleano)
  @IsBoolean()
  DB_SYNCHRONIZE: boolean = false;

  @IsOptional()
  @Transform(aBooleano)
  @IsBoolean()
  DB_LOGGING: boolean = false;

  /** Conexión cifrada (TLS) con MySQL; la exigen casi todos los MySQL en la nube. */
  @IsOptional()
  @Transform(aBooleano)
  @IsBoolean()
  DB_SSL: boolean = false;

  /** Con false se acepta un certificado no verificable (solo si el proveedor lo pide). */
  @IsOptional()
  @Transform(aBooleano)
  @IsBoolean()
  DB_SSL_REJECT_UNAUTHORIZED: boolean = true;

  // --- Autenticación
  @IsString()
  @MinLength(32, {
    message: 'JWT_SECRET debe tener al menos 32 caracteres',
  })
  JWT_SECRET!: string;

  @IsOptional()
  @IsString()
  JWT_EXPIRES_IN: string = '8h';

  @IsOptional()
  @Transform(aNumero)
  @IsInt()
  @Min(8)
  @Max(15)
  BCRYPT_SALT_ROUNDS: number = 10;

  // --- Alertas en tiempo real (RF-02)
  /** Un consumo cuyo total (precio × cantidad) supere este valor genera alerta. */
  @IsOptional()
  @Transform(aNumero)
  @IsInt()
  @Min(0)
  ALERTA_CONSUMO_UMBRAL: number = 200000;

  // --- Correo de reservas (RF-03)
  @IsOptional()
  @Transform(aBooleano)
  @IsBoolean()
  MAIL_ENABLED: boolean = false;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  MAIL_HOST: string = 'smtp.gmail.com';

  @IsOptional()
  @Transform(aNumero)
  @IsInt()
  @Min(1)
  @Max(65535)
  MAIL_PORT: number = 465;

  @IsOptional()
  @Transform(aBooleano)
  @IsBoolean()
  MAIL_SECURE: boolean = true;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  MAIL_USER?: string;

  @IsOptional()
  @IsString()
  MAIL_PASS?: string;

  @IsOptional()
  @IsString()
  MAIL_PASSWORD?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  MAIL_FROM?: string;

  // --- Administrador inicial (se crea solo si no existe ningún usuario)
  @IsOptional()
  @IsString()
  @MaxLength(50)
  ADMIN_USUARIO?: string;

  @IsOptional()
  @IsString()
  ADMIN_CORREO?: string;

  @IsOptional()
  @IsString()
  @MinLength(8, {
    message: 'ADMIN_PASSWORD debe tener al menos 8 caracteres',
  })
  ADMIN_PASSWORD?: string;

  // --- Documentación
  @IsOptional()
  @Transform(aBooleano)
  @IsBoolean()
  SWAGGER_ENABLED: boolean = true;

  @IsOptional()
  @IsString()
  SWAGGER_PATH: string = 'docs';
}

export function validarEntorno(
  configuracion: Record<string, unknown>,
): VariablesEntorno {
  // Una variable vacía (por ejemplo `PORT=`) toma el valor por defecto,
  // excepto CORS_MAX_AGE y los límites de rate limit, que se validan
  // estrictamente.
  const variablesNumericasSinValorVacio = new Set([
    'CORS_MAX_AGE',
    'THROTTLE_TTL',
    'THROTTLE_LIMIT',
    'THROTTLE_LOGIN_LIMIT',
    'THROTTLE_ESCRITURA_LIMIT',
  ]);
  const definidas = Object.fromEntries(
    Object.entries(configuracion).filter(
      ([nombre, valor]) =>
        valor !== undefined &&
        (valor !== '' || variablesNumericasSinValorVacio.has(nombre)),
    ),
  );

  const variables = plainToInstance(VariablesEntorno, definidas, {
    exposeDefaultValues: true,
  });

  const errores = validateSync(variables, { skipMissingProperties: false });

  if (errores.length > 0) {
    const detalle = errores
      .map((error) => Object.values(error.constraints ?? {}).join(', '))
      .join('\n  - ');

    throw new Error(`Variables de entorno inválidas:\n  - ${detalle}`);
  }

  if (
    variables.NODE_ENV?.trim().toLowerCase() === 'production' &&
    variables.CORS_ORIGIN.includes('*')
  ) {
    throw new Error(
      'Variables de entorno inválidas:\n  - CORS_ORIGIN no puede incluir el comodín "*" en producción',
    );
  }

  // Node aplica el cambio de zona horaria en cuanto se asigna process.env.TZ.
  if (variables.TZ) {
    process.env.TZ = variables.TZ;
  }

  return variables;
}
