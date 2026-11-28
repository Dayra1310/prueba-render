import { PartialType } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';
import { CreateUsuarioDto } from './create-usuario.dto';

export class UpdateUsuarioDto extends PartialType(CreateUsuarioDto) {
  /** false desactiva la cuenta: el usuario ya no puede iniciar sesión. */
  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
