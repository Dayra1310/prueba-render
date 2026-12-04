import { ConfigService } from '@nestjs/config';
import { opcionesSsl } from '../../../src/database/database.module';

const config = (valores: Record<string, unknown>) =>
  ({
    get: (clave: string, porDefecto?: unknown) =>
      clave in valores ? valores[clave] : porDefecto,
  }) as unknown as ConfigService;

describe('opcionesSsl', () => {
  it('sin DB_SSL la conexión no se cifra (MySQL local)', () => {
    expect(opcionesSsl(config({}))).toBeUndefined();
    expect(opcionesSsl(config({ DB_SSL: false }))).toBeUndefined();
  });

  it('con DB_SSL cifra y verifica el certificado por defecto', () => {
    expect(opcionesSsl(config({ DB_SSL: true }))).toEqual({
      rejectUnauthorized: true,
    });
  });

  it('permite aceptar certificados no verificables si se pide', () => {
    expect(
      opcionesSsl(config({ DB_SSL: true, DB_SSL_REJECT_UNAUTHORIZED: false })),
    ).toEqual({ rejectUnauthorized: false });
  });
});
