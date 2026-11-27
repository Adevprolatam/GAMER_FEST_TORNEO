# Auditoría de separación MariaDB / MongoDB

## Hallazgo principal

El backend original tenía `databasePool` en `config/database.config.ts`. `server.ts` lo inicializaba directamente y `app.cjs` solo exportaba Express para Passenger. Por eso cPanel podía responder HTTP sin ejecutar el mismo flujo de conexión de MariaDB/MongoDB que se usaba localmente.

## Dependencias MariaDB encontradas

- `repositories/game.repository.ts`: juegos, candidatos, participantes individuales, equipos y estadísticas.
- `repositories/participant.repository.ts`: conteo e identificación de participantes, usuarios, inscripciones, conteos públicos, equipos y participantes públicos.
- `public-catalog.service.ts`: usa conteos, nombres, equipos y participantes públicos de MariaDB mientras el catálogo/tórneos permanecen en MongoDB.
- `game.service.ts` y `participant.service.ts`: conservan sus contratos; ahora consumen el cliente HTTP.

Las consultas existentes fueron reutilizadas en `MariaDB-Service/repositories/` con parámetros SQL y límites de paginación. No se añadió un endpoint de SQL arbitrario.

## Arquitectura implementada

```text
Frontend / Render Backend
        │
        ├── MongoDB Atlas directo
        └── HTTPS + Bearer SERVICE_API_KEY
                    │
                    ▼
        cPanel MariaDB Service en /juegos
                    │
                    ▼
        MariaDB local de solo lectura
```

El backend principal ya no importa `mariadb`, `MYSQL_*` ni `databasePool`. El servicio cPanel es el único que conserva esas credenciales.

## Prueba integrada local

Resultado validado:

```text
MariaDB Service health/live: 200
Petición sin Bearer: 401
Petición autorizada de juegos: 200
Backend health/ready: mariaDb=available, mongoDb=available
Backend public/games: 200 con 12 juegos
app.cjs principal: CPANEL_MAIN_ENTRYPOINT={mariaDb:true,mongoDb:true}
app.cjs MariaDB Service: CPANEL_MARIADB_ENTRYPOINT=OK
```

Esta prueba es local; no constituye una prueba del hosting hasta desplegar ambos artefactos y configurar sus variables reales.
