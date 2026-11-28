import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  /** Nombre de usuario o correo electrónico. */
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  usuario!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(72)
  password!: string;
}
