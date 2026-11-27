# Relación entidad-relación

```mermaid
erDiagram
  ad_models {
    bigint id
    timestamp created_at
    timestamp updated_at
    varchar title
    varchar description
    varchar image_url
    tinyint active
  }
  cache {
    varchar key
    mediumtext value
    int expiration
  }
  cache_locks {
    varchar key
    varchar owner
    int expiration
  }
  comprobantes_pago {
    bigint id
    char nro_comprobante
    bigint user_id
    timestamp created_at
    timestamp updated_at
  }
  equipos {
    bigint id
    bigint user_id
    bigint id_juego
    varchar nombre_equipo
    text miembros
    timestamp created_at
    timestamp updated_at
  }
  failed_jobs {
    bigint id
    varchar uuid
    text connection
    text queue
    longtext payload
    longtext exception
    timestamp failed_at
  }
  ganadores_grupales {
    bigint id
    bigint id_juego
    bigint id_equipo
    int posicion
    timestamp created_at
    timestamp updated_at
  }
  ganadores_individuales {
    bigint id
    bigint id_juego
    bigint user_id
    int posicion
    timestamp created_at
    timestamp updated_at
  }
  inscripciones_grupales {
    bigint id
    bigint id_equipo
    bigint id_juego
    enum estado
    varchar comprobante_pago
    varchar nro_comprobante
    double valor_comprobante
    enum estado_pago
    timestamp created_at
    timestamp updated_at
  }
  inscripciones_individuales {
    bigint id
    bigint user_id
    bigint id_juego
    enum estado
    varchar comprobante_pago
    varchar nro_comprobante
    double valor_comprobante
    enum estado_pago
    timestamp created_at
    timestamp updated_at
  }
  jobs {
    bigint id
    varchar queue
    longtext payload
    tinyint attempts
    int reserved_at
    int available_at
    int created_at
  }
  job_batches {
    varchar id
    varchar name
    int total_jobs
    int pending_jobs
    int failed_jobs
    longtext failed_job_ids
    mediumtext options
    int cancelled_at
    int created_at
    int finished_at
  }
  juegos {
    bigint id
    varchar nombre
    varchar genero
    decimal costo_inscripcion
    date fecha_limite_inscripcion
    enum modalidad
    varchar img_id
    varchar reglamentos_pdf
    tinyint active
    int max_participantes
    timestamp created_at
    timestamp updated_at
  }
  migrations {
    int id
    varchar migration
    int batch
  }
  model_has_permissions {
    bigint permission_id
    varchar model_type
    bigint model_id
  }
  model_has_roles {
    bigint role_id
    varchar model_type
    bigint model_id
  }
  password_reset_tokens {
    varchar email
    varchar token
    timestamp created_at
  }
  permissions {
    bigint id
    varchar name
    varchar guard_name
    timestamp created_at
    timestamp updated_at
  }
  roles {
    bigint id
    varchar name
    varchar guard_name
    timestamp created_at
    timestamp updated_at
  }
  role_has_permissions {
    bigint permission_id
    bigint role_id
  }
  role_user {
    bigint id
    bigint role_id
    bigint user_id
    timestamp created_at
    timestamp updated_at
  }
  sessions {
    varchar id
    bigint user_id
    varchar ip_address
    text user_agent
    longtext payload
    int last_activity
  }
  sponsors {
    bigint id
    varchar nombre
    varchar url_pagina
    varchar url_imagen
    tinyint active
    timestamp created_at
    timestamp updated_at
  }
  users {
    bigint id
    varchar name
    varchar email
    varchar phone
    timestamp email_verified_at
    varchar password
    varchar remember_token
    timestamp created_at
    timestamp updated_at
  }
```

Solo se dibujan relaciones explícitas declaradas como claves foráneas. Las relaciones implícitas requieren validación funcional.
