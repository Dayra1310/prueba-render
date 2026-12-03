import { BadRequestException, ConflictException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { traducirErrorBaseDatos } from '../../../src/common/filtros/error-base-datos.filter';

const errorMysql = (code: string, sqlMessage = '') =>
  new QueryFailedError(
    'INSERT ...',
    [],
    Object.assign(new Error(sqlMessage), {
      code,
      sqlMessage,
    }),
  );

describe('traducirErrorBaseDatos', () => {
  it('traduce un duplicado de índice conocido a 409 con mensaje propio', () => {
    const respuesta = traducirErrorBaseDatos(
      errorMysql(
        'ER_DUP_ENTRY',
        "Duplicate entry '123' for key 'huesped.IDX_b5221917bc0a7da92fbe80bfad'",
      ),
    );

    expect(respuesta).toBeInstanceOf(ConflictException);
    expect(respuesta?.message).toBe('Ya existe un huésped con ese documento');
  });

  it('usa un mensaje genérico para un índice desconocido', () => {
    const respuesta = traducirErrorBaseDatos(
      errorMysql('ER_DUP_ENTRY', "Duplicate entry 'x' for key 'otro.IDX_x'"),
    );

    expect(respuesta?.message).toBe('Ya existe un registro con esos datos');
  });

  it('traduce violaciones de claves foráneas y CHECK', () => {
    expect(
      traducirErrorBaseDatos(errorMysql('ER_ROW_IS_REFERENCED_2')),
    ).toBeInstanceOf(ConflictException);
    expect(
      traducirErrorBaseDatos(errorMysql('ER_NO_REFERENCED_ROW_2')),
    ).toBeInstanceOf(BadRequestException);
    expect(
      traducirErrorBaseDatos(errorMysql('ER_CHECK_CONSTRAINT_VIOLATED')),
    ).toBeInstanceOf(BadRequestException);
  });

  it('deja pasar los errores que no son de datos', () => {
    expect(traducirErrorBaseDatos(errorMysql('ER_BAD_FIELD_ERROR'))).toBeNull();
  });
});
