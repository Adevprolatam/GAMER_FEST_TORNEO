# GamerFest Backend

Backend TypeScript/Express sobre MariaDB externa de solo lectura.

## Ejecución

1. Para desarrollo local, usar `.env.local` mediante `npm run dev`; no modificar `.env`.
2. Configurar `SERVICE_API_KEY` con una clave local segura; no modificar ni publicar `.env`.
3. Ejecutar `npm run dev`.

API: `http://localhost:3000/api/v1/health/live`.
Readiness: `http://localhost:3000/api/v1/health/ready`.
Swagger: `http://localhost:3000/api/docs`.
Juegos: `GET /api/v1/games`, con detalle, participantes, equipos y estadísticas por ID o slug.

Autenticación interna: `POST /api/v1/auth/login`; usuarios y sesiones se almacenan en MongoDB `GamerFest`. `POST /api/v1/auth/register` permite registrar jueces públicamente; `POST /api/v1/users` permite que un administrador cree jueces. Ninguna ruta permite crear administradores.
Los endpoints administrativos de participantes requieren el header `x-service-key`.

## Verificación

`npm run db:up`, `npm run db:status`, `npm run dev`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` y `npm run start`.

La elegibilidad (`estado_pago=verificado` y `estado` inscrito/asistido) es una propuesta provisional documentada, no una regla confirmada por la organización.
