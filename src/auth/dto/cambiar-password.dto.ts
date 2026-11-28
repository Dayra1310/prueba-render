import {
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CambiarPasswordDto {
  @IsString()
  @IsNotEmpty()
  password_actual!: string;

  /** Mínimo 8 caracteres, con al menos una letra y un número. */
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'password_nueva debe contener al menos una letra y un número',
  })
  password_nueva!: string;
}
