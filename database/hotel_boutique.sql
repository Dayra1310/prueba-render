-- =============================================================
-- BlueHorizon Resort - Esquema de base de datos (MySQL 8)
-- -------------------------------------------------------------
-- Con DB_SYNCHRONIZE=false, TypeORM NO crea las tablas. Ejecuta este
-- script una vez antes de levantar la API:
--
--   mysql -u root -p < database/hotel_boutique.sql
--
-- Debe mantenerse alineado con las entidades de src/**/entities.
--
-- Nombres de índices y claves foráneas: los IDX_... y FK_... son los que
-- genera TypeORM para estas entidades. No los cambies: si no coinciden,
-- al activar DB_SYNCHRONIZE=true TypeORM los borraría y volvería a crear.
-- =============================================================

CREATE DATABASE IF NOT EXISTS hotel_boutique
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE hotel_boutique;

-- Categorías de habitación y su tarifa vigente por noche.
CREATE TABLE IF NOT EXISTS tipo_habitacion (
  id            INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  nombre        VARCHAR(100)   NOT NULL,
  precio_noche  DECIMAL(10, 2) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY IDX_81d09acf1be6f601fa85f7cfb8 (nombre),
  CONSTRAINT chk_tipo_habitacion_precio CHECK (precio_noche > 0)
) ENGINE = InnoDB;

-- Habitaciones físicas del hotel.
CREATE TABLE IF NOT EXISTS habitacion (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  numero              VARCHAR(10)  NOT NULL,
  piso                INT          NOT NULL,
  tipo_habitacion_id  INT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY IDX_9a043433cedab3151f43cf200c (numero),
  CONSTRAINT FK_0fb1a345c792448badfb7b17a37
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
  UNIQUE KEY IDX_b5221917bc0a7da92fbe80bfad (documento)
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
  -- ACTIVA: reservada o en curso. CANCELADA: anulada (no ocupa la habitación).
  -- FINALIZADA: el huésped hizo check-out.
  estado                 ENUM('ACTIVA', 'CANCELADA', 'FINALIZADA') NOT NULL DEFAULT 'ACTIVA',
  fecha_checkout         DATETIME       NULL,
  PRIMARY KEY (id),
  KEY FK_35ade9ff342d47f3cfdf5e5d222 (huesped_id),
  KEY FK_5ea07a963cdbd8f7606e2a43762 (habitacion_id),
  -- Acelera la búsqueda de solapamientos y la consulta de disponibilidad.
  KEY idx_estadia_habitacion_fechas (habitacion_id, fecha_entrada, fecha_salida),
  CONSTRAINT chk_estadia_fechas CHECK (fecha_salida > fecha_entrada),
  CONSTRAINT FK_35ade9ff342d47f3cfdf5e5d222
    FOREIGN KEY (huesped_id) REFERENCES huesped (id)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT FK_5ea07a963cdbd8f7606e2a43762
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
  CONSTRAINT FK_0a358010ac240b83ce98d4ee07a
    FOREIGN KEY (estadia_id) REFERENCES estadia (id)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE = InnoDB;

-- Usuarios del sistema (login con JWT). La contraseña se guarda como hash
-- bcrypt. El primer ADMIN se crea al arrancar la API con las variables
-- ADMIN_* del .env si esta tabla está vacía.
CREATE TABLE IF NOT EXISTS usuario (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre          VARCHAR(100) NOT NULL,
  usuario         VARCHAR(50)  NOT NULL,
  correo          VARCHAR(150) NOT NULL,
  password        VARCHAR(255) NOT NULL,
  rol             ENUM('ADMIN', 'RECEPCIONISTA') NOT NULL DEFAULT 'RECEPCIONISTA',
  activo          TINYINT(1)   NOT NULL DEFAULT 1,
  fecha_creacion  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY IDX_9921cd8ed63a072b8f93ead80f (usuario),
  UNIQUE KEY IDX_349ecb64acc4355db443ca17cb (correo)
) ENGINE = InnoDB;
