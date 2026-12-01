-- ============================================================================
-- base_datos.sql - Base de datos del servicio de registro e inicio de sesion
-- Evidencia GA7-220501096-AA5-EV01 - Diseño y desarrollo de servicios web (caso)
-- Motor: MySQL 8 (InnoDB)
-- Ejecutar con:  mysql -u root < base_datos.sql
-- ============================================================================
CREATE DATABASE IF NOT EXISTS servicio_autenticacion
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE servicio_autenticacion;

-- Un usuario por fila. La contrasena NUNCA se guarda en texto plano:
-- se guarda su hash (scrypt con sal aleatoria), con formato "sal:hash".
CREATE TABLE IF NOT EXISTS usuario (
  id_usuario      INT          NOT NULL AUTO_INCREMENT,
  usuario         VARCHAR(30)  NOT NULL,
  contrasena_hash VARCHAR(255) NOT NULL,
  fecha_registro  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT pk_usuario PRIMARY KEY (id_usuario),
  -- El nombre de usuario no se puede repetir (el servicio lo guarda en minusculas).
  CONSTRAINT uq_usuario UNIQUE (usuario),
  CONSTRAINT chk_usuario_longitud CHECK (CHAR_LENGTH(usuario) BETWEEN 4 AND 30)
) ENGINE=InnoDB;
