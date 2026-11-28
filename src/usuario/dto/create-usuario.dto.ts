import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Rol } from '../enums/rol.enum';

export class CreateUsuarioDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  nombre!: string;

  /** Nombre de usuario para iniciar sesión (letras, números, punto, guion y guion bajo). */
  @IsString()
  @MinLength(3)
  @MaxLength(50)
  @Matches(/^[a-zA-Z0-9._-]+$/, {
    message:
      'usuario solo puede contener letras, números, punto, guion y guion bajo',
  })
  usuario!: string;

  @IsEmail()
  @MaxLength(150)
  correo!: string;

  /** Mínimo 8 caracteres, con al menos una letra y un número. */
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'password debe contener al menos una letra y un número',
  })
  password!: string;

  @IsOptional()
  @IsEnum(Rol)
  rol?: Rol;
}
