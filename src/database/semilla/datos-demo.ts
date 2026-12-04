import { Rol } from '../../usuario/enums/rol.enum';

/**
 * Datos de demostración. El catálogo (tipos y habitaciones) replica el que el
 * equipo ya cargó en la base local, así una base nueva (por ejemplo en Render)
 * queda igual. Los huéspedes usan el dominio reservado example.com, que nunca
 * entrega correos: así la demo no escribe a personas reales.
 */

/** Contraseña de los usuarios de demostración (cámbiala si la base es pública). */
export const PASSWORD_DEMO = 'Demo12345';

export const TIPOS_HABITACION: { nombre: string; precio_noche: number }[] = [
  { nombre: 'Suite Presidencial', precio_noche: 150 },
  { nombre: 'Estándar Single', precio_noche: 45 },
  { nombre: 'Estándar Double', precio_noche: 60 },
  { nombre: 'Deluxe King', precio_noche: 85 },
  { nombre: 'Junior Suite', precio_noche: 110 },
  { nombre: 'Suite Ejecutiva', precio_noche: 130 },
  { nombre: 'Habitación Familiar', precio_noche: 95 },
  { nombre: 'Villa Vista al Mar', precio_noche: 220 },
  { nombre: 'Bungalow Privado', precio_noche: 180 },
  { nombre: 'Penthouse Imperial', precio_noche: 350 },
  { nombre: 'Habitación Temática', precio_noche: 75 },
  { nombre: 'Estudio Loft', precio_noche: 90 },
  { nombre: 'Habitación Accesible', precio_noche: 50 },
  { nombre: 'Suite Eco-Friendly', precio_noche: 115 },
  { nombre: 'Cabaña Rústica', precio_noche: 70 },
  { nombre: 'Suite con Jacuzzi', precio_noche: 140 },
  { nombre: 'Habitación Business', precio_noche: 80 },
  { nombre: 'Suite Nupcial', precio_noche: 200 },
  { nombre: 'Minisuite Confort', precio_noche: 65 },
  { nombre: 'Suite Panorámica', precio_noche: 165 },
];

export const HABITACIONES: { numero: string; piso: number; tipo: string }[] = [
  { numero: '001', piso: 0, tipo: 'Cabaña Rústica' },
  { numero: '101', piso: 1, tipo: 'Estándar Single' },
  { numero: '102', piso: 1, tipo: 'Estándar Double' },
  { numero: '103', piso: 1, tipo: 'Habitación Familiar' },
  { numero: '104', piso: 1, tipo: 'Habitación Accesible' },
  { numero: '105', piso: 1, tipo: 'Minisuite Confort' },
  { numero: '201', piso: 2, tipo: 'Deluxe King' },
  { numero: '202', piso: 2, tipo: 'Junior Suite' },
  { numero: '203', piso: 2, tipo: 'Habitación Temática' },
  { numero: '204', piso: 2, tipo: 'Estudio Loft' },
  { numero: '205', piso: 2, tipo: 'Habitación Business' },
  { numero: '301', piso: 3, tipo: 'Suite Presidencial' },
  { numero: '302', piso: 3, tipo: 'Suite Ejecutiva' },
  { numero: '303', piso: 3, tipo: 'Suite Eco-Friendly' },
  { numero: '304', piso: 3, tipo: 'Suite con Jacuzzi' },
  { numero: '305', piso: 3, tipo: 'Suite Nupcial' },
  { numero: '401', piso: 4, tipo: 'Villa Vista al Mar' },
  { numero: '402', piso: 4, tipo: 'Bungalow Privado' },
  { numero: '501', piso: 5, tipo: 'Penthouse Imperial' },
  { numero: '502', piso: 5, tipo: 'Suite Panorámica' },
];

export const USUARIOS: {
  nombre: string;
  usuario: string;
  correo: string;
  rol: Rol;
}[] = [
  {
    nombre: 'Laura Gómez',
    usuario: 'laura',
    correo: 'laura@bluehorizon.example.com',
    rol: Rol.RECEPCIONISTA,
  },
  {
    nombre: 'Andrés Ruiz',
    usuario: 'andres',
    correo: 'andres@bluehorizon.example.com',
    rol: Rol.RECEPCIONISTA,
  },
  {
    nombre: 'Valentina Ortiz',
    usuario: 'valentina',
    correo: 'valentina@bluehorizon.example.com',
    rol: Rol.ADMIN,
  },
];

export const HUESPEDES: {
  nombre: string;
  apellido: string;
  documento: string;
  telefono: string;
}[] = [
  {
    nombre: 'Camila',
    apellido: 'Restrepo',
    documento: '1020304501',
    telefono: '3001234501',
  },
  {
    nombre: 'Santiago',
    apellido: 'Mejía',
    documento: '1020304502',
    telefono: '3001234502',
  },
  {
    nombre: 'Daniela',
    apellido: 'Ospina',
    documento: '1020304503',
    telefono: '3001234503',
  },
  {
    nombre: 'Mateo',
    apellido: 'Cárdenas',
    documento: '1020304504',
    telefono: '3001234504',
  },
  {
    nombre: 'Valeria',
    apellido: 'Quintero',
    documento: '1020304505',
    telefono: '3001234505',
  },
  {
    nombre: 'Martín',
    apellido: 'Arango',
    documento: '1020304506',
    telefono: '3001234506',
  },
  {
    nombre: 'Isabella',
    apellido: 'Moreno',
    documento: '1020304507',
    telefono: '3001234507',
  },
  {
    nombre: 'Nicolás',
    apellido: 'Herrera',
    documento: '1020304508',
    telefono: '3001234508',
  },
  {
    nombre: 'Mariana',
    apellido: 'Castaño',
    documento: '1020304509',
    telefono: '3001234509',
  },
  {
    nombre: 'Juan Pablo',
    apellido: 'Zapata',
    documento: '1020304510',
    telefono: '3001234510',
  },
  {
    nombre: 'Sofía',
    apellido: 'Londoño',
    documento: '1020304511',
    telefono: '3001234511',
  },
  {
    nombre: 'Alejandro',
    apellido: 'Pineda',
    documento: '1020304512',
    telefono: '3001234512',
  },
  {
    nombre: 'Gabriela',
    apellido: 'Rincón',
    documento: '1020304513',
    telefono: '3001234513',
  },
  {
    nombre: 'Tomás',
    apellido: 'Villegas',
    documento: '1020304514',
    telefono: '3001234514',
  },
  {
    nombre: 'Luciana',
    apellido: 'Duque',
    documento: '1020304515',
    telefono: '3001234515',
  },
  {
    nombre: 'Emilio',
    apellido: 'Salazar',
    documento: '1020304516',
    telefono: '3001234516',
  },
];

/** Consumos típicos del hotel, en la misma escala de precios del catálogo. */
export const CONSUMOS: {
  descripcion: string;
  precio: number;
  maximo: number;
}[] = [
  { descripcion: 'Desayuno buffet', precio: 12, maximo: 3 },
  { descripcion: 'Cena en el restaurante', precio: 35, maximo: 2 },
  { descripcion: 'Coctel en el bar de playa', precio: 10, maximo: 3 },
  { descripcion: 'Minibar', precio: 8, maximo: 3 },
  { descripcion: 'Lavandería', precio: 15, maximo: 2 },
  { descripcion: 'Masaje relajante', precio: 70, maximo: 1 },
  { descripcion: 'Tour en lancha', precio: 120, maximo: 1 },
  { descripcion: 'Clase de surf', precio: 45, maximo: 2 },
  { descripcion: 'Traslado al aeropuerto', precio: 25, maximo: 1 },
];
