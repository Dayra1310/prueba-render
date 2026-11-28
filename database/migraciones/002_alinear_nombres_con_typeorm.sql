-- =============================================================
-- Migración 002: alinear índices y claves foráneas con TypeORM
-- -------------------------------------------------------------
-- TypeORM nombra los índices únicos (IDX_...) y las claves foráneas (FK_...)
-- con un hash. Si la base usa otros nombres, al activar DB_SYNCHRONIZE=true
-- TypeORM los borra y los vuelve a crear, y elimina los índices que no
-- conoce. Esta migración deja la base con los nombres que esperan las
-- entidades y agrega el índice de búsqueda de estadías.
--
-- Es idempotente: se puede ejecutar varias veces y sirve tanto para bases
-- creadas por TypeORM como para las creadas con versiones anteriores de
-- hotel_boutique.sql (nombres uq_... y fk_...).
--
--   mysql -u root -p hotel_boutique < database/migraciones/002_alinear_nombres_con_typeorm.sql
-- =============================================================

DROP PROCEDURE IF EXISTS bh_renombrar_indice;
DROP PROCEDURE IF EXISTS bh_renombrar_fk;
DROP PROCEDURE IF EXISTS bh_crear_indice;

DELIMITER //

-- Renombra un índice si existe con el nombre viejo y aún no existe el nuevo.
CREATE PROCEDURE bh_renombrar_indice(IN tabla VARCHAR(64), IN viejo VARCHAR(64), IN nuevo VARCHAR(64))
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.STATISTICS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = tabla AND INDEX_NAME = viejo)
     AND NOT EXISTS (SELECT 1 FROM information_schema.STATISTICS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = tabla AND INDEX_NAME = nuevo) THEN
    SET @bh_sql = CONCAT('ALTER TABLE `', tabla, '` RENAME INDEX `', viejo, '` TO `', nuevo, '`');
    PREPARE sentencia FROM @bh_sql;
    EXECUTE sentencia;
    DEALLOCATE PREPARE sentencia;
  END IF;
END //

-- Reemplaza una clave foránea con nombre viejo por la misma clave con el nombre nuevo.
CREATE PROCEDURE bh_renombrar_fk(IN tabla VARCHAR(64), IN viejo VARCHAR(64), IN nuevo VARCHAR(64),
                                 IN columna VARCHAR(64), IN tabla_ref VARCHAR(64))
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.TABLE_CONSTRAINTS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = tabla
               AND CONSTRAINT_NAME = viejo AND CONSTRAINT_TYPE = 'FOREIGN KEY') THEN
    SET @bh_sql = CONCAT('ALTER TABLE `', tabla, '` DROP FOREIGN KEY `', viejo, '`');
    PREPARE sentencia FROM @bh_sql;
    EXECUTE sentencia;
    DEALLOCATE PREPARE sentencia;

    SET @bh_sql = CONCAT('ALTER TABLE `', tabla, '` ADD CONSTRAINT `', nuevo, '` FOREIGN KEY (`', columna,
                         '`) REFERENCES `', tabla_ref, '` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT');
    PREPARE sentencia FROM @bh_sql;
    EXECUTE sentencia;
    DEALLOCATE PREPARE sentencia;
  END IF;

  -- El índice que respalda la clave foránea también toma el nombre nuevo.
  CALL bh_renombrar_indice(tabla, viejo, nuevo);
END //

-- Crea un índice si todavía no existe.
CREATE PROCEDURE bh_crear_indice(IN tabla VARCHAR(64), IN nombre VARCHAR(64), IN columnas VARCHAR(255))
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.STATISTICS
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = tabla AND INDEX_NAME = nombre) THEN
    SET @bh_sql = CONCAT('CREATE INDEX `', nombre, '` ON `', tabla, '` (', columnas, ')');
    PREPARE sentencia FROM @bh_sql;
    EXECUTE sentencia;
    DEALLOCATE PREPARE sentencia;
  END IF;
END //

DELIMITER ;

-- Índices únicos
CALL bh_renombrar_indice('tipo_habitacion', 'uq_tipo_habitacion_nombre', 'IDX_81d09acf1be6f601fa85f7cfb8');
CALL bh_renombrar_indice('habitacion', 'uq_habitacion_numero', 'IDX_9a043433cedab3151f43cf200c');
CALL bh_renombrar_indice('huesped', 'uq_huesped_documento', 'IDX_b5221917bc0a7da92fbe80bfad');
CALL bh_renombrar_indice('usuario', 'uq_usuario_usuario', 'IDX_9921cd8ed63a072b8f93ead80f');
CALL bh_renombrar_indice('usuario', 'uq_usuario_correo', 'IDX_349ecb64acc4355db443ca17cb');

-- Claves foráneas
CALL bh_renombrar_fk('habitacion', 'fk_habitacion_tipo_habitacion', 'FK_0fb1a345c792448badfb7b17a37', 'tipo_habitacion_id', 'tipo_habitacion');
CALL bh_renombrar_fk('estadia', 'fk_estadia_huesped', 'FK_35ade9ff342d47f3cfdf5e5d222', 'huesped_id', 'huesped');
CALL bh_renombrar_fk('estadia', 'fk_estadia_habitacion', 'FK_5ea07a963cdbd8f7606e2a43762', 'habitacion_id', 'habitacion');
CALL bh_renombrar_fk('consumo', 'fk_consumo_estadia', 'FK_0a358010ac240b83ce98d4ee07a', 'estadia_id', 'estadia');

-- Índice de búsqueda de solapamientos y disponibilidad
CALL bh_crear_indice('estadia', 'idx_estadia_habitacion_fechas', '`habitacion_id`, `fecha_entrada`, `fecha_salida`');

DROP PROCEDURE bh_renombrar_indice;
DROP PROCEDURE bh_renombrar_fk;
DROP PROCEDURE bh_crear_indice;
