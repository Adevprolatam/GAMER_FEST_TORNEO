# Análisis de la base de datos

- Base: `biznetiq_gamerfest`
- Motor: `11.4.13-MariaDB-cll-lve-log`
- Objetos: 24
- Generado: 2026-11-24T19:26:20.623Z

Los nombres y reglas descritos aquí provienen de metadatos y DDL reales. No se descargaron valores personales.

## Objetos y conteos

| Objeto | Tipo | Registros exactos | Estimación InnoDB |
|---|---|---:|---:|
| ad_models | BASE TABLE | 0 | 0 |
| cache | BASE TABLE | 0 | 0 |
| cache_locks | BASE TABLE | 0 | 0 |
| comprobantes_pago | BASE TABLE | 1 | 1 |
| equipos | BASE TABLE | 0 | 0 |
| failed_jobs | BASE TABLE | 0 | 0 |
| ganadores_grupales | BASE TABLE | 0 | 0 |
| ganadores_individuales | BASE TABLE | 0 | 0 |
| inscripciones_grupales | BASE TABLE | 0 | 0 |
| inscripciones_individuales | BASE TABLE | 1 | 1 |
| jobs | BASE TABLE | 0 | 0 |
| job_batches | BASE TABLE | 0 | 0 |
| juegos | BASE TABLE | 12 | 12 |
| migrations | BASE TABLE | 21 | 18 |
| model_has_permissions | BASE TABLE | 0 | 0 |
| model_has_roles | BASE TABLE | 0 | 0 |
| password_reset_tokens | BASE TABLE | 0 | 0 |
| permissions | BASE TABLE | 35 | 21 |
| roles | BASE TABLE | 2 | 2 |
| role_has_permissions | BASE TABLE | 35 | 35 |
| role_user | BASE TABLE | 19 | 19 |
| sessions | BASE TABLE | 87 | 86 |
| sponsors | BASE TABLE | 0 | 0 |
| users | BASE TABLE | 19 | 19 |

## ad_models

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| id | bigint(20) unsigned | NO | PRI | auto_increment |
| created_at | timestamp | YES |  |  |
| updated_at | timestamp | YES |  |  |
| title | varchar(255) | NO |  |  |
| description | varchar(255) | YES |  |  |
| image_url | varchar(255) | YES |  |  |
| active | tinyint(1) | NO |  |  |

### Índices

- PRIMARY: BTREE, columna id, unique=true

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `ad_models` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `title` varchar(255) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `image_url` varchar(255) DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## cache

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| key | varchar(255) | NO | PRI |  |
| value | mediumtext | NO |  |  |
| expiration | int(11) | NO |  |  |

### Índices

- PRIMARY: BTREE, columna key, unique=true

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `cache` (
  `key` varchar(255) NOT NULL,
  `value` mediumtext NOT NULL,
  `expiration` int(11) NOT NULL,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## cache_locks

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| key | varchar(255) | NO | PRI |  |
| owner | varchar(255) | NO |  |  |
| expiration | int(11) | NO |  |  |

### Índices

- PRIMARY: BTREE, columna key, unique=true

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `cache_locks` (
  `key` varchar(255) NOT NULL,
  `owner` varchar(255) NOT NULL,
  `expiration` int(11) NOT NULL,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## comprobantes_pago

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| id | bigint(20) unsigned | NO | PRI | auto_increment |
| nro_comprobante | char(8) | NO | UNI |  |
| user_id | bigint(20) unsigned | NO | MUL |  |
| created_at | timestamp | YES |  |  |
| updated_at | timestamp | YES |  |  |

### Índices

- comprobantes_pago_nro_comprobante_unique: BTREE, columna nro_comprobante, unique=true
- comprobantes_pago_user_id_index: BTREE, columna user_id, unique=false
- PRIMARY: BTREE, columna id, unique=true

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `comprobantes_pago` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `nro_comprobante` char(8) NOT NULL,
  `user_id` bigint(20) unsigned NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `comprobantes_pago_nro_comprobante_unique` (`nro_comprobante`),
  KEY `comprobantes_pago_user_id_index` (`user_id`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## equipos

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| id | bigint(20) unsigned | NO | PRI | auto_increment |
| user_id | bigint(20) unsigned | NO | MUL |  |
| id_juego | bigint(20) unsigned | NO | MUL |  |
| nombre_equipo | varchar(255) | NO |  |  |
| miembros | text | NO |  |  |
| created_at | timestamp | YES |  |  |
| updated_at | timestamp | YES |  |  |

### Índices

- equipos_id_juego_foreign: BTREE, columna id_juego, unique=false
- equipos_user_id_foreign: BTREE, columna user_id, unique=false
- PRIMARY: BTREE, columna id, unique=true

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `equipos` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned NOT NULL,
  `id_juego` bigint(20) unsigned NOT NULL,
  `nombre_equipo` varchar(255) NOT NULL,
  `miembros` text NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `equipos_id_juego_foreign` (`id_juego`),
  KEY `equipos_user_id_foreign` (`user_id`),
  CONSTRAINT `equipos_id_juego_foreign` FOREIGN KEY (`id_juego`) REFERENCES `juegos` (`id`) ON DELETE CASCADE,
  CONSTRAINT `equipos_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## failed_jobs

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| id | bigint(20) unsigned | NO | PRI | auto_increment |
| uuid | varchar(255) | NO | UNI |  |
| connection | text | NO |  |  |
| queue | text | NO |  |  |
| payload | longtext | NO |  |  |
| exception | longtext | NO |  |  |
| failed_at | timestamp | NO |  |  |

### Índices

- failed_jobs_uuid_unique: BTREE, columna uuid, unique=true
- PRIMARY: BTREE, columna id, unique=true

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `failed_jobs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `uuid` varchar(255) NOT NULL,
  `connection` text NOT NULL,
  `queue` text NOT NULL,
  `payload` longtext NOT NULL,
  `exception` longtext NOT NULL,
  `failed_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `failed_jobs_uuid_unique` (`uuid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## ganadores_grupales

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| id | bigint(20) unsigned | NO | PRI | auto_increment |
| id_juego | bigint(20) unsigned | NO | MUL |  |
| id_equipo | bigint(20) unsigned | NO | MUL |  |
| posicion | int(11) | NO |  |  |
| created_at | timestamp | YES |  |  |
| updated_at | timestamp | YES |  |  |

### Índices

- ganadores_grupales_id_equipo_foreign: BTREE, columna id_equipo, unique=false
- ganadores_grupales_id_juego_foreign: BTREE, columna id_juego, unique=false
- PRIMARY: BTREE, columna id, unique=true

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `ganadores_grupales` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `id_juego` bigint(20) unsigned NOT NULL,
  `id_equipo` bigint(20) unsigned NOT NULL,
  `posicion` int(11) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `ganadores_grupales_id_juego_foreign` (`id_juego`),
  KEY `ganadores_grupales_id_equipo_foreign` (`id_equipo`),
  CONSTRAINT `ganadores_grupales_id_equipo_foreign` FOREIGN KEY (`id_equipo`) REFERENCES `equipos` (`id`),
  CONSTRAINT `ganadores_grupales_id_juego_foreign` FOREIGN KEY (`id_juego`) REFERENCES `juegos` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## ganadores_individuales

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| id | bigint(20) unsigned | NO | PRI | auto_increment |
| id_juego | bigint(20) unsigned | NO | MUL |  |
| user_id | bigint(20) unsigned | NO | MUL |  |
| posicion | int(11) | NO |  |  |
| created_at | timestamp | YES |  |  |
| updated_at | timestamp | YES |  |  |

### Índices

- ganadores_individuales_id_juego_foreign: BTREE, columna id_juego, unique=false
- ganadores_individuales_user_id_foreign: BTREE, columna user_id, unique=false
- PRIMARY: BTREE, columna id, unique=true

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `ganadores_individuales` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `id_juego` bigint(20) unsigned NOT NULL,
  `user_id` bigint(20) unsigned NOT NULL,
  `posicion` int(11) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `ganadores_individuales_id_juego_foreign` (`id_juego`),
  KEY `ganadores_individuales_user_id_foreign` (`user_id`),
  CONSTRAINT `ganadores_individuales_id_juego_foreign` FOREIGN KEY (`id_juego`) REFERENCES `juegos` (`id`),
  CONSTRAINT `ganadores_individuales_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## inscripciones_grupales

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| id | bigint(20) unsigned | NO | PRI | auto_increment |
| id_equipo | bigint(20) unsigned | NO | MUL |  |
| id_juego | bigint(20) unsigned | NO | MUL |  |
| estado | enum('inscrito','asistido','cancelado') | NO |  |  |
| comprobante_pago | varchar(255) | YES |  |  |
| nro_comprobante | varchar(255) | YES |  |  |
| valor_comprobante | double | YES |  |  |
| estado_pago | enum('verificado','pendiente','cancelado') | NO |  |  |
| created_at | timestamp | YES |  |  |
| updated_at | timestamp | YES |  |  |

### Índices

- inscripciones_grupales_id_equipo_foreign: BTREE, columna id_equipo, unique=false
- inscripciones_grupales_id_equipo_id_juego_unique: BTREE, columna id_equipo, unique=true
- inscripciones_grupales_id_equipo_id_juego_unique: BTREE, columna id_juego, unique=true
- inscripciones_grupales_id_juego_foreign: BTREE, columna id_juego, unique=false
- PRIMARY: BTREE, columna id, unique=true

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `inscripciones_grupales` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `id_equipo` bigint(20) unsigned NOT NULL,
  `id_juego` bigint(20) unsigned NOT NULL,
  `estado` enum('inscrito','asistido','cancelado') NOT NULL,
  `comprobante_pago` varchar(255) DEFAULT NULL,
  `nro_comprobante` varchar(255) DEFAULT NULL,
  `valor_comprobante` double DEFAULT NULL,
  `estado_pago` enum('verificado','pendiente','cancelado') NOT NULL DEFAULT 'pendiente',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `inscripciones_grupales_id_equipo_id_juego_unique` (`id_equipo`,`id_juego`),
  KEY `inscripciones_grupales_id_equipo_foreign` (`id_equipo`),
  KEY `inscripciones_grupales_id_juego_foreign` (`id_juego`),
  CONSTRAINT `inscripciones_grupales_id_equipo_foreign` FOREIGN KEY (`id_equipo`) REFERENCES `equipos` (`id`) ON DELETE CASCADE,
  CONSTRAINT `inscripciones_grupales_id_juego_foreign` FOREIGN KEY (`id_juego`) REFERENCES `juegos` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## inscripciones_individuales

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| id | bigint(20) unsigned | NO | PRI | auto_increment |
| user_id | bigint(20) unsigned | NO | MUL |  |
| id_juego | bigint(20) unsigned | NO | MUL |  |
| estado | enum('inscrito','asistido','cancelado') | NO |  |  |
| comprobante_pago | varchar(255) | YES |  |  |
| nro_comprobante | varchar(255) | YES |  |  |
| valor_comprobante | double | YES |  |  |
| estado_pago | enum('verificado','pendiente','cancelado') | NO |  |  |
| created_at | timestamp | YES |  |  |
| updated_at | timestamp | YES |  |  |

### Índices

- inscripciones_individuales_id_juego_foreign: BTREE, columna id_juego, unique=false
- inscripciones_individuales_user_id_foreign: BTREE, columna user_id, unique=false
- inscripciones_individuales_user_id_id_juego_unique: BTREE, columna user_id, unique=true
- inscripciones_individuales_user_id_id_juego_unique: BTREE, columna id_juego, unique=true
- PRIMARY: BTREE, columna id, unique=true

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `inscripciones_individuales` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned NOT NULL,
  `id_juego` bigint(20) unsigned NOT NULL,
  `estado` enum('inscrito','asistido','cancelado') NOT NULL,
  `comprobante_pago` varchar(255) DEFAULT NULL,
  `nro_comprobante` varchar(255) DEFAULT NULL,
  `valor_comprobante` double DEFAULT NULL,
  `estado_pago` enum('verificado','pendiente','cancelado') NOT NULL DEFAULT 'pendiente',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `inscripciones_individuales_user_id_id_juego_unique` (`user_id`,`id_juego`),
  KEY `inscripciones_individuales_user_id_foreign` (`user_id`),
  KEY `inscripciones_individuales_id_juego_foreign` (`id_juego`),
  CONSTRAINT `inscripciones_individuales_id_juego_foreign` FOREIGN KEY (`id_juego`) REFERENCES `juegos` (`id`),
  CONSTRAINT `inscripciones_individuales_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## jobs

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| id | bigint(20) unsigned | NO | PRI | auto_increment |
| queue | varchar(255) | NO | MUL |  |
| payload | longtext | NO |  |  |
| attempts | tinyint(3) unsigned | NO |  |  |
| reserved_at | int(10) unsigned | YES |  |  |
| available_at | int(10) unsigned | NO |  |  |
| created_at | int(10) unsigned | NO |  |  |

### Índices

- jobs_queue_index: BTREE, columna queue, unique=false
- PRIMARY: BTREE, columna id, unique=true

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `jobs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `queue` varchar(255) NOT NULL,
  `payload` longtext NOT NULL,
  `attempts` tinyint(3) unsigned NOT NULL,
  `reserved_at` int(10) unsigned DEFAULT NULL,
  `available_at` int(10) unsigned NOT NULL,
  `created_at` int(10) unsigned NOT NULL,
  PRIMARY KEY (`id`),
  KEY `jobs_queue_index` (`queue`)
) ENGINE=InnoDB AUTO_INCREMENT=46 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## job_batches

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| id | varchar(255) | NO | PRI |  |
| name | varchar(255) | NO |  |  |
| total_jobs | int(11) | NO |  |  |
| pending_jobs | int(11) | NO |  |  |
| failed_jobs | int(11) | NO |  |  |
| failed_job_ids | longtext | NO |  |  |
| options | mediumtext | YES |  |  |
| cancelled_at | int(11) | YES |  |  |
| created_at | int(11) | NO |  |  |
| finished_at | int(11) | YES |  |  |

### Índices

- PRIMARY: BTREE, columna id, unique=true

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `job_batches` (
  `id` varchar(255) NOT NULL,
  `name` varchar(255) NOT NULL,
  `total_jobs` int(11) NOT NULL,
  `pending_jobs` int(11) NOT NULL,
  `failed_jobs` int(11) NOT NULL,
  `failed_job_ids` longtext NOT NULL,
  `options` mediumtext DEFAULT NULL,
  `cancelled_at` int(11) DEFAULT NULL,
  `created_at` int(11) NOT NULL,
  `finished_at` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## juegos

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| id | bigint(20) unsigned | NO | PRI | auto_increment |
| nombre | varchar(50) | NO |  |  |
| genero | varchar(50) | NO |  |  |
| costo_inscripcion | decimal(10,2) | NO |  |  |
| fecha_limite_inscripcion | date | NO |  |  |
| modalidad | enum('individual','grupo') | NO |  |  |
| img_id | varchar(255) | NO |  |  |
| reglamentos_pdf | varchar(500) | YES |  |  |
| active | tinyint(1) | NO |  |  |
| max_participantes | int(11) | YES |  |  |
| created_at | timestamp | YES |  |  |
| updated_at | timestamp | YES |  |  |

### Índices

- PRIMARY: BTREE, columna id, unique=true

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `juegos` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `nombre` varchar(50) NOT NULL,
  `genero` varchar(50) NOT NULL,
  `costo_inscripcion` decimal(10,2) NOT NULL,
  `fecha_limite_inscripcion` date NOT NULL,
  `modalidad` enum('individual','grupo') NOT NULL,
  `img_id` varchar(255) NOT NULL DEFAULT 'sample_img',
  `reglamentos_pdf` varchar(500) DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `max_participantes` int(11) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## migrations

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| id | int(10) unsigned | NO | PRI | auto_increment |
| migration | varchar(255) | NO |  |  |
| batch | int(11) | NO |  |  |

### Índices

- PRIMARY: BTREE, columna id, unique=true

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `migrations` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `migration` varchar(255) NOT NULL,
  `batch` int(11) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=35 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## model_has_permissions

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| permission_id | bigint(20) unsigned | NO | PRI |  |
| model_type | varchar(255) | NO | PRI |  |
| model_id | bigint(20) unsigned | NO | PRI |  |

### Índices

- model_has_permissions_model_id_model_type_index: BTREE, columna model_id, unique=false
- model_has_permissions_model_id_model_type_index: BTREE, columna model_type, unique=false
- PRIMARY: BTREE, columna permission_id, unique=true
- PRIMARY: BTREE, columna model_id, unique=true
- PRIMARY: BTREE, columna model_type, unique=true

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `model_has_permissions` (
  `permission_id` bigint(20) unsigned NOT NULL,
  `model_type` varchar(255) NOT NULL,
  `model_id` bigint(20) unsigned NOT NULL,
  PRIMARY KEY (`permission_id`,`model_id`,`model_type`),
  KEY `model_has_permissions_model_id_model_type_index` (`model_id`,`model_type`),
  CONSTRAINT `model_has_permissions_permission_id_foreign` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## model_has_roles

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| role_id | bigint(20) unsigned | NO | PRI |  |
| model_type | varchar(255) | NO | PRI |  |
| model_id | bigint(20) unsigned | NO | PRI |  |

### Índices

- model_has_roles_model_id_model_type_index: BTREE, columna model_id, unique=false
- model_has_roles_model_id_model_type_index: BTREE, columna model_type, unique=false
- PRIMARY: BTREE, columna role_id, unique=true
- PRIMARY: BTREE, columna model_id, unique=true
- PRIMARY: BTREE, columna model_type, unique=true

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `model_has_roles` (
  `role_id` bigint(20) unsigned NOT NULL,
  `model_type` varchar(255) NOT NULL,
  `model_id` bigint(20) unsigned NOT NULL,
  PRIMARY KEY (`role_id`,`model_id`,`model_type`),
  KEY `model_has_roles_model_id_model_type_index` (`model_id`,`model_type`),
  CONSTRAINT `model_has_roles_role_id_foreign` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## password_reset_tokens

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| email | varchar(255) | NO | PRI |  |
| token | varchar(255) | NO |  |  |
| created_at | timestamp | YES |  |  |

### Índices

- PRIMARY: BTREE, columna email, unique=true

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `password_reset_tokens` (
  `email` varchar(255) NOT NULL,
  `token` varchar(255) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## permissions

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| id | bigint(20) unsigned | NO | PRI | auto_increment |
| name | varchar(255) | NO | MUL |  |
| guard_name | varchar(255) | NO |  |  |
| created_at | timestamp | YES |  |  |
| updated_at | timestamp | YES |  |  |

### Índices

- permissions_name_guard_name_unique: BTREE, columna name, unique=true
- permissions_name_guard_name_unique: BTREE, columna guard_name, unique=true
- PRIMARY: BTREE, columna id, unique=true

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `permissions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `guard_name` varchar(255) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `permissions_name_guard_name_unique` (`name`,`guard_name`)
) ENGINE=InnoDB AUTO_INCREMENT=36 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## roles

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| id | bigint(20) unsigned | NO | PRI | auto_increment |
| name | varchar(255) | NO | MUL |  |
| guard_name | varchar(255) | NO |  |  |
| created_at | timestamp | YES |  |  |
| updated_at | timestamp | YES |  |  |

### Índices

- PRIMARY: BTREE, columna id, unique=true
- roles_name_guard_name_unique: BTREE, columna name, unique=true
- roles_name_guard_name_unique: BTREE, columna guard_name, unique=true

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `roles` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `guard_name` varchar(255) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `roles_name_guard_name_unique` (`name`,`guard_name`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## role_has_permissions

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| permission_id | bigint(20) unsigned | NO | PRI |  |
| role_id | bigint(20) unsigned | NO | PRI |  |

### Índices

- PRIMARY: BTREE, columna permission_id, unique=true
- PRIMARY: BTREE, columna role_id, unique=true
- role_has_permissions_role_id_foreign: BTREE, columna role_id, unique=false

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `role_has_permissions` (
  `permission_id` bigint(20) unsigned NOT NULL,
  `role_id` bigint(20) unsigned NOT NULL,
  PRIMARY KEY (`permission_id`,`role_id`),
  KEY `role_has_permissions_role_id_foreign` (`role_id`),
  CONSTRAINT `role_has_permissions_permission_id_foreign` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE CASCADE,
  CONSTRAINT `role_has_permissions_role_id_foreign` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## role_user

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| id | bigint(20) unsigned | NO | PRI | auto_increment |
| role_id | bigint(20) unsigned | NO | MUL |  |
| user_id | bigint(20) unsigned | NO | MUL |  |
| created_at | timestamp | YES |  |  |
| updated_at | timestamp | YES |  |  |

### Índices

- PRIMARY: BTREE, columna id, unique=true
- role_user_role_id_index: BTREE, columna role_id, unique=false
- role_user_user_id_index: BTREE, columna user_id, unique=false

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `role_user` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `role_id` bigint(20) unsigned NOT NULL,
  `user_id` bigint(20) unsigned NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `role_user_role_id_index` (`role_id`),
  KEY `role_user_user_id_index` (`user_id`),
  CONSTRAINT `role_user_role_id_foreign` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE,
  CONSTRAINT `role_user_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=23 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## sessions

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| id | varchar(255) | NO | PRI |  |
| user_id | bigint(20) unsigned | YES | MUL |  |
| ip_address | varchar(45) | YES |  |  |
| user_agent | text | YES |  |  |
| payload | longtext | NO |  |  |
| last_activity | int(11) | NO | MUL |  |

### Índices

- PRIMARY: BTREE, columna id, unique=true
- sessions_last_activity_index: BTREE, columna last_activity, unique=false
- sessions_user_id_index: BTREE, columna user_id, unique=false

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `sessions` (
  `id` varchar(255) NOT NULL,
  `user_id` bigint(20) unsigned DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` text DEFAULT NULL,
  `payload` longtext NOT NULL,
  `last_activity` int(11) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `sessions_user_id_index` (`user_id`),
  KEY `sessions_last_activity_index` (`last_activity`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## sponsors

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| id | bigint(20) unsigned | NO | PRI | auto_increment |
| nombre | varchar(255) | NO |  |  |
| url_pagina | varchar(255) | YES |  |  |
| url_imagen | varchar(255) | YES |  |  |
| active | tinyint(1) | NO |  |  |
| created_at | timestamp | YES |  |  |
| updated_at | timestamp | YES |  |  |

### Índices

- PRIMARY: BTREE, columna id, unique=true

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `sponsors` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `nombre` varchar(255) NOT NULL,
  `url_pagina` varchar(255) DEFAULT NULL,
  `url_imagen` varchar(255) DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```

## users

### Columnas

| Columna | Tipo | Nulo | Clave | Extra |
|---|---|---|---|---|
| id | bigint(20) unsigned | NO | PRI | auto_increment |
| name | varchar(255) | NO |  |  |
| email | varchar(255) | NO | UNI |  |
| phone | varchar(20) | YES |  |  |
| email_verified_at | timestamp | YES |  |  |
| password | varchar(255) | NO |  |  |
| remember_token | varchar(100) | YES |  |  |
| created_at | timestamp | YES |  |  |
| updated_at | timestamp | YES |  |  |

### Índices

- PRIMARY: BTREE, columna id, unique=true
- users_email_unique: BTREE, columna email, unique=true

### Claves foráneas

No se encontraron claves foráneas explícitas.

### DDL

```sql
CREATE TABLE `users` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `email` varchar(255) NOT NULL,
  `phone` varchar(20) DEFAULT '',
  `email_verified_at` timestamp NULL DEFAULT NULL,
  `password` varchar(255) NOT NULL,
  `remember_token` varchar(100) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_email_unique` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=23 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
```
