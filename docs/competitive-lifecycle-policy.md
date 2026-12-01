# Política central del ciclo de vida competitivo

## Estados existentes

`DRAFT -> OPEN -> CHECK_IN -> READY -> IN_PROGRESS -> PAUSED -> FINISHED`.

Desde `DRAFT`, `OPEN` y `CHECK_IN` también existe la transición a `CANCELLED`; una competición cancelada o finalizada es de solo lectura. `READY` es el estado preparado para iniciar, pero publicar la organización no cambia `Tournament.status`.

## Operaciones

La política está centralizada en `services/competitive/lifecycle-policy.service.ts` y devuelve `{ allowed, code, message, requiresReview }` para:

- selección de participantes;
- generación de estructura;
- edición y guardado de organización;
- publicación;
- planificación de partidas;
- inicio de competición;
- registro y corrección de resultados.

`DRAFT`, `OPEN`, `CHECK_IN` y `READY` permiten preparar la competición. `OPEN` ya no falla por una restricción heredada de `DRAFT/READY`. La generación inicial se bloquea si ya existe una organización o partida oficial para evitar redistribución automática. Si se cambia la selección después de una organización existente, se permite guardar pero se devuelve `requiresReview`.

El inicio requiere `READY` y una organización publicada, sin convertir automáticamente una publicación en `IN_PROGRESS`. Las partidas iniciadas o finalizadas protegen la estructura; las correcciones de resultados siguen requiriendo motivo y respetan dependencias.

## Frontend

`GET /judge/competitions/:competitionId/organization` devuelve `operationPolicy`. El Tournament Studio usa esa respuesta para habilitar acciones, mostrar el motivo de bloqueo y evitar botones duplicados o acciones que sólo terminarían en un error de estado.

## Verificación

- Política unitaria: `services/competitive/lifecycle-policy.test.ts`.
- `npm.cmd run build`: PASS.
- `npm.cmd run typecheck`: PASS.
- `npm.cmd test`: 43 PASS, 1 prueba Mongo aislada omitida.
- `npm.cmd run test:integration`: 1 PASS, 1 prueba Mongo aislada omitida.
- `npm.cmd run frontend:build`: PASS.
- No se hicieron escrituras en MariaDB.
