# Desarrollo local GamerFest

## Seguridad del dump

El archivo original `biznetiq_gamerfest.sql` fue inspeccionado y contiene datos de producción, incluyendo usuarios, hashes, correos, teléfonos, sesiones, IPs, user agents, payloads y tokens. No se importa directamente. Está excluido mediante `.gitignore`.

La base local usa únicamente un esquema enfocado en la API actual y datos ficticios. El catálogo de 12 juegos se conservó porque no contiene datos personales. Los equipos usan un formato provisional local en `miembros`, porque el dump no tenía equipos que permitieran confirmar el formato real.

## Archivos locales

- `database/init/01-schema.sql`: tablas `users`, `juegos`, `equipos`, `inscripciones_individuales` e `inscripciones_grupales`, con claves e índices.
- `database/init/02-catalog.sql`: catálogo ficticio/no personal de 12 juegos reales del sistema.
- `database/init/03-seed.sql`: 50 usuarios y escenarios locales de inscripciones.
- `.env.local`: credenciales solo locales; no subir ni modificar `.env`.

Los scripts de inicialización de MariaDB se ejecutan automáticamente solo cuando el volumen se crea por primera vez.

## Comandos

```powershell
npm run db:up
npm run db:status
npm run dev
```

El backend usa explícitamente `.env.local` en `npm run dev` y se conecta a `127.0.0.1:3307`. La base local se publica solo en loopback; no se expone a la red.

Para ver logs:

```powershell
npm run db:logs
```

Para detener el contenedor sin borrar datos:

```powershell
npm run db:down
```

No usar `docker compose down -v` salvo que se quiera eliminar deliberadamente el volumen local y repetir la importación.

## Verificación

```text
GET http://localhost:3000/api/v1/health/live
GET http://localhost:3000/api/v1/health/ready
GET http://localhost:3000/api/v1/participants
```

Los participantes requieren el header `x-service-key` tomado de `.env.local`. La base local confirmó MariaDB 11.4.13, 50 usuarios, 12 juegos, 10 inscripciones individuales, 3 equipos y 3 inscripciones grupales.

## Producción

La conexión de cPanel continúa usando variables de entorno propias y `ssl: true`. `.env.local`, el dump original y los datos locales no deben subirse al hosting ni incluirse en el ZIP de producción.
