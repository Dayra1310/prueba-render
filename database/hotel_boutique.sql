-- =============================================================
-- BlueHorizon Resort - Esquema de base de datos (MySQL 8)
-- -------------------------------------------------------------
-- La API usa `synchronize: false`, por lo que TypeORM NO crea las
-- tablas. Ejecuta este script una vez antes de levantar la API:
--
--   mysql -u root -p < database/hotel_boutique.sql
--
-- Debe mantenerse alineado con las entidades de src/**/entities.
-- =============================================================

CREATE DATABASE IF NOT EXISTS hotel_boutique
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE hotel_boutique;

-- Categorías de habitación y su tarifa vigente por noche.
CREATE TABLE IF NOT EXISTS tipo_habitacion (
  id            INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  nombre        VARCHAR(100)   NOT NULL,
  precio_noche  DECIMAL(10, 2) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_tipo_habitacion_nombre (nombre),
  CONSTRAINT chk_tipo_habitacion_precio CHECK (precio_noche > 0)
) ENGINE = InnoDB;

-- Habitaciones físicas del hotel.
CREATE TABLE IF NOT EXISTS habitacion (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  numero              VARCHAR(10)  NOT NULL,
  piso                INT          NOT NULL,
  tipo_habitacion_id  INT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_habitacion_numero (numero),
  CONSTRAINT fk_habitacion_tipo_habitacion
    FOREIGN KEY (tipo_habitacion_id) REFERENCES tipo_habitacion (id)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE = InnoDB;

-- Huéspedes registrados.
CREATE TABLE IF NOT EXISTS huesped (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre     VARCHAR(100) NOT NULL,
  apellido   VARCHAR(100) NOT NULL,
  documento  VARCHAR(20)  NOT NULL,
  telefono   VARCHAR(20)  NULL,
  correo     VARCHAR(150) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_huesped_documento (documento)
) ENGINE = InnoDB;

-- Estadías. `precio_noche_aplicado` congela la tarifa del momento de la
-- reserva para que los cambios de precio no alteren el historial.
CREATE TABLE IF NOT EXISTS estadia (
  id                     INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  huesped_id             INT UNSIGNED   NOT NULL,
  habitacion_id          INT UNSIGNED   NOT NULL,
  fecha_entrada          DATE           NOT NULL,
  fecha_salida           DATE           NOT NULL,
  precio_noche_aplicado  DECIMAL(10, 2) NOT NULL,
  PRIMARY KEY (id),
  -- Acelera la búsqueda de solapamientos y la consulta de disponibilidad.
  KEY idx_estadia_habitacion_fechas (habitacion_id, fecha_entrada, fecha_salida),
  CONSTRAINT chk_estadia_fechas CHECK (fecha_salida > fecha_entrada),
  CONSTRAINT fk_estadia_huesped
    FOREIGN KEY (huesped_id) REFERENCES huesped (id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT fk_estadia_habitacion
    FOREIGN KEY (habitacion_id) REFERENCES habitacion (id)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE = InnoDB;

-- Consumos y servicios adicionales cargados a una estadía.
CREATE TABLE IF NOT EXISTS consumo (
  id           INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  estadia_id   INT UNSIGNED   NOT NULL,
  descripcion  VARCHAR(150)   NOT NULL,
  precio       DECIMAL(10, 2) NOT NULL,
  cantidad     INT UNSIGNED   NOT NULL DEFAULT 1,
  fecha        DATETIME       NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT chk_consumo_precio CHECK (precio >= 0),
  CONSTRAINT chk_consumo_cantidad CHECK (cantidad >= 1),
  CONSTRAINT fk_consumo_estadia
    FOREIGN KEY (estadia_id) REFERENCES estadia (id)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE = InnoDB;
