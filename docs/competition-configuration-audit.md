# Auditoría y contrato de configuración competitiva

## Hechos verificados

- MariaDB expone `juegos.modalidad` como `individual` o `grupo` y `juegos.max_participantes` como un entero nullable.
- Las inscripciones individuales se relacionan con `inscripciones_individuales.user_id` y las grupales con `inscripciones_grupales.id_equipo`; el equipo real se identifica por `equipos.id`.
- El cupo externo no permite concluir por sí solo si un valor grupal representa jugadores o equipos. GamerFest lo muestra como `unidad no confirmada` hasta que exista una regla externa verificable.
- El catálogo Mongo conserva el último valor externo en `CatalogGame.source.maxParticipants` y la fecha en `sync.lastSyncedAt`.
- La auditoría Mongo del 30 de noviembre de 2026 encontró 14 competiciones, 7 asignaciones de participantes, 1 estado legado, 0 organizaciones y 0 partidas oficiales.
- `40 (cartas físicas) 2026` está en `CANCELLED`, con modalidad `TEAM`, plantilla de 2 titulares y sin cupo externo informado.

## Fuentes internas

`CatalogGame.source.maxParticipants` es el snapshot externo del videojuego. `Tournament.capacity` contiene la política de la competición, el snapshot usado al crearla y su límite efectivo. `Tournament.maxParticipants` se conserva como compatibilidad histórica y refleja el límite efectivo actual.

La configuración ejecutable queda en `Tournament.competitiveConfiguration`. Los documentos antiguos que solo tienen `competitiveConfig` se adaptan mediante `adaptLegacyTournamentConfig`; no se borran ni se migran automáticamente.

## Política de cupos

- `INHERIT_EXTERNAL`: usa el valor actual verificado del catálogo; si falta, permanece `null`.
- Cuando el valor existe pero la unidad grupal no está confirmada, se muestra como referencia y no se usa para limitar equipos automáticamente.
- `CUSTOM_LIMIT`: requiere un entero positivo y puede conservar un límite superior al cupo externo cuando ya existen participantes; el cupo externo queda como referencia y advertencia operativa.
- `null`, ausencia y `0` se mantienen diferenciados.
- `POST /judge/games/:gameId/refresh-capacity` actualiza el snapshot interno leyendo MariaDB. No escribe en MariaDB.
- Una disminución externa no elimina participantes, no regenera estructuras y no altera partidas o resultados oficiales.

## Pendientes deliberados

- No se ejecutó una migración destructiva ni se alteraron documentos existentes.
- No se inventaron restricciones de composición para juegos grupales sin evidencia externa.
- Los formatos no declarados como ejecutables por `GET /judge/competitive-capabilities` aparecen bloqueados en el wizard.
