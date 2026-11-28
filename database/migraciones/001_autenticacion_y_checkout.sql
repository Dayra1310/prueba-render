-- =============================================================
-- Migración 001: autenticación, check-out y cancelación
-- -------------------------------------------------------------
-- Para bases creadas ANTES de esta versión. Es idempotente: se puede
-- ejecutar más de una vez y funciona tanto si la tabla estadia ya tiene la
-- columna `estado` (ENUM('ACTIVA','CANCELADA')) como si no la tiene.
-- Si creas la base desde cero, hotel_boutique.sql ya incluye estos cambios.
--
--   mysql -u root -p hotel_boutique < database/migraciones/001_autenticacion_y_checkout.sql
-- =============================================================

-- 1. estadia.estado con los tres estados. Las filas existentes conservan su valor.
SET @existe_estado := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'estadia' AND COLUMN_NAME = 'estado'
);
SET @sql := IF(
  @existe_estado = 0,
  'ALTER TABLE estadia ADD COLUMN estado ENUM(''ACTIVA'', ''CANCELADA'', ''FINALIZADA'') NOT NULL DEFAULT ''ACTIVA'' AFTER precio_noche_aplicado',
  'ALTER TABLE estadia MODIFY COLUMN estado ENUM(''ACTIVA'', ''CANCELADA'', ''FINALIZADA'') NOT NULL DEFAULT ''ACTIVA'''
);
PREPARE sentencia FROM @sql;
EXECUTE sentencia;
DEALLOCATE PREPARE sentencia;

-- 2. estadia.fecha_checkout (momento del check-out).
SET @existe_checkout := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'estadia' AND COLUMN_NAME = 'fecha_checkout'
);
SET @sql := IF(
  @existe_checkout = 0,
  'ALTER TABLE estadia ADD COLUMN fecha_checkout DATETIME NULL AFTER estado',
  'DO 0'
);
PREPARE sentencia FROM @sql;
EXECUTE sentencia;
DEALLOCATE PREPARE sentencia;

-- 3. Usuarios del sistema (login con JWT).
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
