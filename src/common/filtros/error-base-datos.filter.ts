import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ConflictException,
  HttpException,
  Logger,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { QueryFailedError } from 'typeorm';

/**
 * Mensaje para cada índice único. Los nombres son los que genera TypeORM
 * (ver database/hotel_boutique.sql).
 */
const MENSAJES_DUPLICADO: Record<string, string> = {
  IDX_81d09acf1be6f601fa85f7cfb8:
    'Ya existe un tipo de habitación con ese nombre',
  IDX_9a043433cedab3151f43cf200c: 'Ya existe una habitación con ese número',
  IDX_b5221917bc0a7da92fbe80bfad: 'Ya existe un huésped con ese documento',
  IDX_9921cd8ed63a072b8f93ead80f:
    'Ya existe un usuario con ese nombre de usuario',
  IDX_349ecb64acc4355db443ca17cb: 'Ya existe un usuario con ese correo',
};

interface ErrorMysql {
  code?: string;
  sqlMessage?: string;
}

/**
 * Convierte un error de MySQL en la respuesta HTTP que le corresponde, o
 * devuelve null si no es un error de datos conocido.
 *
 * Los servicios ya validan duplicados y dependencias antes de escribir, pero
 * entre esa validación y el INSERT otra petición simultánea puede ganar la
 * carrera; en ese caso la base de datos rechaza la operación y aquí se
 * responde con el mismo 409 que habría dado la validación.
 */
export function traducirErrorBaseDatos(
  error: QueryFailedError,
): HttpException | null {
  const { code, sqlMessage = '' } = (error.driverError ?? {}) as ErrorMysql;

  switch (code) {
    case 'ER_DUP_ENTRY': {
      const indice = /for key '(?:[^.']+\.)?([^']+)'/.exec(sqlMessage)?.[1];
      return new ConflictException(
        (indice && MENSAJES_DUPLICADO[indice]) ??
          'Ya existe un registro con esos datos',
      );
    }
    case 'ER_ROW_IS_REFERENCED':
    case 'ER_ROW_IS_REFERENCED_2':
      return new ConflictException(
        'No se puede eliminar o modificar el registro porque tiene registros asociados',
      );
    case 'ER_NO_REFERENCED_ROW':
    case 'ER_NO_REFERENCED_ROW_2':
      return new BadRequestException('El registro relacionado no existe');
    case 'ER_CHECK_CONSTRAINT_VIOLATED':
      return new BadRequestException(
        'Los datos no cumplen las reglas de la base de datos',
      );
    case 'ER_DATA_TOO_LONG':
      return new BadRequestException(
        'Uno de los valores supera la longitud permitida',
      );
    case 'ER_LOCK_DEADLOCK':
    case 'ER_LOCK_WAIT_TIMEOUT':
      return new ConflictException(
        'La operación chocó con otra simultánea; inténtalo de nuevo',
      );
    default:
      return null;
  }
}

/** Filtro global para los errores de base de datos (registrado en AppModule). */
@Catch(QueryFailedError)
export class ErrorBaseDatosFilter extends BaseExceptionFilter {
  private readonly logger = new Logger(ErrorBaseDatosFilter.name);

  catch(error: QueryFailedError, host: ArgumentsHost): void {
    const respuesta = traducirErrorBaseDatos(error);

    if (respuesta) {
      this.logger.warn(
        `${respuesta.getStatus()} por restricción de la base de datos: ${error.message}`,
      );
      super.catch(respuesta, host);
      return;
    }

    super.catch(error, host);
  }
}
