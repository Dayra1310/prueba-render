import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Consumo } from '../../consumo/entities/consumo.entity';
import { Habitacion } from '../../habitacion/entities/habitacion.entity';
import { Huesped } from '../../huesped/entities/huesped.entity';
import { EstadoEstadia } from '../enums/estado-estadia.enum';

// Acelera la búsqueda de solapamientos y la consulta de disponibilidad.
@Index('idx_estadia_habitacion_fechas', [
  'habitacion',
  'fecha_entrada',
  'fecha_salida',
])
@Entity('estadia')
export class Estadia {
  @PrimaryGeneratedColumn({
    type: 'int',
    unsigned: true,
  })
  id!: number;

  @ManyToOne(() => Huesped, (huesped) => huesped.estadias, {
    nullable: false,
    onDelete: 'RESTRICT',
    onUpdate: 'RESTRICT',
  })
  @JoinColumn({ name: 'huesped_id' })
  huesped!: Huesped;

  @ManyToOne(() => Habitacion, (habitacion) => habitacion.estadias, {
    nullable: false,
    onDelete: 'RESTRICT',
    onUpdate: 'RESTRICT',
  })
  @JoinColumn({ name: 'habitacion_id' })
  habitacion!: Habitacion;

  @Column({
    type: 'date',
  })
  fecha_entrada!: string;

  @Column({
    type: 'date',
  })
  fecha_salida!: string;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
  })
  precio_noche_aplicado!: number;

  @Column({
    type: 'enum',
    enum: EstadoEstadia,
    default: EstadoEstadia.ACTIVA,
  })
  estado!: EstadoEstadia;

  /** Momento en que se registró el check-out (null mientras está activa). */
  @Column({
    type: 'datetime',
    nullable: true,
  })
  fecha_checkout!: Date | null;

  @OneToMany(() => Consumo, (consumo) => consumo.estadia)
  consumos!: Consumo[];
}
