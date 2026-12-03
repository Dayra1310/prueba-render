import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/** Mensaje `sala.unirse`: el cliente pide unirse a una sala del canal. */
export class UnirseSalaDto {
  /** Nombre de la sala, por ejemplo `rol:ADMIN`. */
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  sala!: string;
}
