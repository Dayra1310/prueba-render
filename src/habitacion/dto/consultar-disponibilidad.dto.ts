import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, Matches, Min } from 'class-validator';
import { FORMATO_FECHA } from '../../common/utils/fechas.util';

export class ConsultarDisponibilidadDto {
  @IsDateString({ strict: true })
  @Matches(FORMATO_FECHA, {
    message: 'fecha_entrada debe tener el formato YYYY-MM-DD',
  })
  fecha_entrada!: string;

  @IsDateString({ strict: true })
  @Matches(FORMATO_FECHA, {
    message: 'fecha_salida debe tener el formato YYYY-MM-DD',
  })
  fecha_salida!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tipo_habitacion_id?: number;
}
