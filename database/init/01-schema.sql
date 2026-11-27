CREATE DATABASE IF NOT EXISTS biznetiq_gamerfest CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE biznetiq_gamerfest;

CREATE TABLE users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(20) DEFAULT '',
  email_verified_at TIMESTAMP NULL DEFAULT NULL,
  password VARCHAR(255) NOT NULL,
  remember_token VARCHAR(100) DEFAULT NULL,
  created_at TIMESTAMP NULL DEFAULT NULL,
  updated_at TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (id), UNIQUE KEY users_email_unique (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE juegos (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  nombre VARCHAR(50) NOT NULL, genero VARCHAR(50) NOT NULL,
  costo_inscripcion DECIMAL(10,2) NOT NULL, fecha_limite_inscripcion DATE NOT NULL,
  modalidad ENUM('individual','grupo') NOT NULL, img_id VARCHAR(255) NOT NULL DEFAULT 'sample_img',
  reglamentos_pdf VARCHAR(500) DEFAULT NULL, active TINYINT(1) NOT NULL DEFAULT 1,
  max_participantes INT DEFAULT NULL, created_at TIMESTAMP NULL DEFAULT NULL, updated_at TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE equipos (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, user_id BIGINT UNSIGNED NOT NULL, id_juego BIGINT UNSIGNED NOT NULL,
  nombre_equipo VARCHAR(255) NOT NULL, miembros TEXT NOT NULL, created_at TIMESTAMP NULL DEFAULT NULL, updated_at TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (id), KEY equipos_id_juego_foreign (id_juego), KEY equipos_user_id_foreign (user_id),
  CONSTRAINT equipos_id_juego_foreign FOREIGN KEY (id_juego) REFERENCES juegos (id) ON DELETE CASCADE,
  CONSTRAINT equipos_user_id_foreign FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE comprobantes_pago (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, nro_comprobante CHAR(8) NOT NULL, user_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NULL DEFAULT NULL, updated_at TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (id), UNIQUE KEY comprobantes_pago_number_unique (nro_comprobante), KEY comprobantes_pago_user_id_index (user_id),
  CONSTRAINT comprobantes_pago_user_id_foreign FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE inscripciones_individuales (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, user_id BIGINT UNSIGNED NOT NULL, id_juego BIGINT UNSIGNED NOT NULL,
  estado ENUM('inscrito','asistido','cancelado') NOT NULL, comprobante_pago VARCHAR(255) DEFAULT NULL,
  nro_comprobante VARCHAR(255) DEFAULT NULL, valor_comprobante DOUBLE DEFAULT NULL,
  estado_pago ENUM('verificado','pendiente','cancelado') NOT NULL DEFAULT 'pendiente', created_at TIMESTAMP NULL DEFAULT NULL, updated_at TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (id), UNIQUE KEY inscripciones_individuales_user_game_unique (user_id,id_juego), KEY inscripciones_individuales_user_id_foreign (user_id), KEY inscripciones_individuales_game_foreign (id_juego),
  CONSTRAINT inscripciones_individuales_game_foreign FOREIGN KEY (id_juego) REFERENCES juegos (id),
  CONSTRAINT inscripciones_individuales_user_id_foreign FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE inscripciones_grupales (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, id_equipo BIGINT UNSIGNED NOT NULL, id_juego BIGINT UNSIGNED NOT NULL,
  estado ENUM('inscrito','asistido','cancelado') NOT NULL, comprobante_pago VARCHAR(255) DEFAULT NULL,
  nro_comprobante VARCHAR(255) DEFAULT NULL, valor_comprobante DOUBLE DEFAULT NULL,
  estado_pago ENUM('verificado','pendiente','cancelado') NOT NULL DEFAULT 'pendiente', created_at TIMESTAMP NULL DEFAULT NULL, updated_at TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (id), UNIQUE KEY inscripciones_grupales_team_game_unique (id_equipo,id_juego), KEY inscripciones_grupales_team_foreign (id_equipo), KEY inscripciones_grupales_game_foreign (id_juego),
  CONSTRAINT inscripciones_grupales_team_foreign FOREIGN KEY (id_equipo) REFERENCES equipos (id) ON DELETE CASCADE,
  CONSTRAINT inscripciones_grupales_game_foreign FOREIGN KEY (id_juego) REFERENCES juegos (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
