import { BadRequestException } from '@nestjs/common';
import { crearPipeValidacion } from '../../../src/common/validacion/validacion';
import { CreateHuespedDto } from '../../../src/huesped/dto/create-huesped.dto';
import { CreateUsuarioDto } from '../../../src/usuario/dto/create-usuario.dto';

describe('validación en español', () => {
  const pipe = crearPipeValidacion();

  const validar = async (dto: unknown, cuerpo: Record<string, unknown>) => {
    try {
      await pipe.transform(cuerpo, { type: 'body', metatype: dto as never });
      return [];
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException);
      return (error as BadRequestException).getResponse() as {
        message: string[];
      };
    }
  };

  it('traduce los mensajes por defecto de class-validator', async () => {
    const respuesta = await validar(CreateHuespedDto, {
      nombre: '',
      apellido: 123,
      documento: 'X'.repeat(21),
      correo: 'no-es-correo',
      extra: true,
    });

    expect(respuesta).toMatchObject({
      message: expect.arrayContaining([
        'nombre no puede estar vacío',
        'apellido debe ser un texto',
        'documento debe tener como máximo 20 caracteres',
        'correo debe ser un correo electrónico válido',
        'la propiedad extra no está permitida',
      ]),
    });
  });

  it('conserva los mensajes personalizados de los DTOs', async () => {
    const respuesta = await validar(CreateUsuarioDto, {
      nombre: 'Ana',
      usuario: 'ana',
      correo: 'ana@bluehorizon.com',
      password: 'soloLetras',
      rol: 'JEFE',
    });

    expect(respuesta).toMatchObject({
      message: expect.arrayContaining([
        'password debe contener al menos una letra y un número',
        'rol debe ser uno de estos valores: ADMIN, RECEPCIONISTA',
      ]),
    });
  });
});
