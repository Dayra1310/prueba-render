import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Rol } from '../enums/rol.enum';

@Entity('usuario')
export class Usuario {
  @PrimaryGeneratedColumn({
    type: 'int',
    unsigned: true,
  })
  id!: number;

  @Column({
    type: 'varchar',
    length: 100,
  })
  nombre!: string;

  @Column({
    type: 'varchar',
    length: 50,
    unique: true,
  })
  usuario!: string;

  @Column({
    type: 'varchar',
    length: 150,
    unique: true,
  })
  correo!: string;

  /** Hash bcrypt. Nunca se devuelve en las consultas (select: false). */
  @Column({
    type: 'varchar',
    length: 255,
    select: false,
  })
  password!: string;

  @Column({
    type: 'enum',
    enum: Rol,
    default: Rol.RECEPCIONISTA,
  })
  rol!: Rol;

  @Column({
    type: 'boolean',
    default: true,
  })
  activo!: boolean;

  @CreateDateColumn({
    type: 'datetime',
  })
  fecha_creacion!: Date;
}
