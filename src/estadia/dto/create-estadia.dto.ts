import { IsDateString, IsInt, IsNotEmpty, Matches, Min } from 'class-validator';
import { FORMATO_FECHA } from '../../common/utils/fechas.util';

export class CreateEstadiaDto {
  @IsInt()
  @Min(1)
  huesped_id!: number;

  @IsInt()
  @Min(1)
  habitacion_id!: number;

  @IsDateString({ strict: true })
  @Matches(FORMATO_FECHA, {
    message: 'fecha_entrada debe tener el formato YYYY-MM-DD',
  })
  @IsNotEmpty()
  fecha_entrada!: string;

  @IsDateString({ strict: true })
  @Matches(FORMATO_FECHA, {
    message: 'fecha_salida debe tener el formato YYYY-MM-DD',
  })
  @IsNotEmpty()
  fecha_salida!: string;
}
