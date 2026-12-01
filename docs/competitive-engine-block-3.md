# Motor competitivo — bloque 3

## Alcance implementado

Este bloque deja operativo el registro y la publicación de resultados sobre `Match.result`, manteniendo adaptadores para los campos históricos (`scoreA`, `scoreB`, `winner`, `roundScores` y `competitors[].score`). No se habilitaron grupos completos, doble eliminación, Battle Royale, React Flow ni un rediseño total del organizador.

## Contrato y configuración efectiva

- `Match.result` es la fuente oficial: estado provisional, confirmado o corregido; unidades, ganador por `competitorKey`, empate, puntuación, actor, fecha, versión y estado de progresión.
- La publicación congela en cada match `effectiveConfiguration` y `competitiveConfigurationVersion`. El resultado se evalúa contra esa instantánea, no contra una configuración mutable posterior.
- Las unidades de serie son reales y contiguas: BO1, BO3 y BO5 respetan `winsRequired`, máximo de unidades y rechazo de unidades innecesarias.
- El almacenamiento temporal usa fechas UTC; la conversión de agenda a Guayaquil continúa siendo responsabilidad de la capa de presentación.

## Motores habilitados

`DIRECT_RESULT`, `AGGREGATE_SCORE`, `TARGET_SCORE` y `WIN_DRAW_LOSS` se evalúan en el servicio puro `result-engine.service.ts`. El mismo contrato soporta series de juegos/mapas/rondas mediante `units`. Battle Royale permanece fuera de este bloque porque requiere una semántica de clasificación distinta y no fue habilitado.

## Flujo de resultados

1. El juez asignado envía resultado parcial o confirmado con `expectedResultVersion`.
2. El backend valida permisos, publicación oficial, estado de la competencia, configuración efectiva, marcador, empate y unidades.
3. Se actualiza `Match.result` y los campos de compatibilidad en una transacción MongoDB cuando el despliegue lo permite.
4. Al confirmar, se propaga el ganador por `dependencies.fromMatchId` al slot exacto del siguiente match, sin crear una partida paralela.
5. Se actualizan estados de participante y se registra `CompetitionAudit`.

Si MongoDB no soporta transacciones, se usa un protocolo de recuperación: el resultado queda provisional mientras se aplica la progresión y sólo después se confirma. La versión optimista evita que dos escrituras concurrentes sobrescriban el mismo resultado.

## Correcciones

Una corrección exige motivo y confirmación. Si cambiaría el ganador de una dependencia ya iniciada o finalizada, o produciría solapamiento horario, se rechaza. Las correcciones aceptadas quedan auditadas y usan estado `CORRECTED`.

## Clasificación

`StandingsEngine` calcula PJ, PG, PE, PP, puntos a favor/en contra, diferencia y puntos de clasificación usando `competitorKey`. Soporta `POINTS`, `WINS`, `DIFFERENCE`, `MAP_DIFFERENCE`, `SCORES_FOR`, `HEAD_TO_HEAD` y `DIRECT_RESULT`; los empates que no se resuelven se conservan con posición compartida y `unresolvedTie`.

La consulta pública sólo expone matches oficiales y resultados confirmados/corregidos. Los campos internos de actor, corrección y auditoría no se proyectan al catálogo público.

## Validación ejecutada

- `npm.cmd run typecheck` — correcto.
- `npm.cmd test` — 6 archivos, 29 pruebas correctas y 1 integración omitida por no existir `MONGODB_TEST_URI`/`MONGODB_TEST_DATABASE`.
- `npm.cmd run test:integration` — pruebas locales correctas; la escritura concurrente real queda preparada pero omitida sin una base aislada explícita.
- `npm.cmd run build` — correcto.
- `npm.cmd run frontend:build` — correcto; Vite mantiene advertencias de tamaño de bundle ya existentes.
- `npm.cmd run verify:competitive-foundations` — consulta de sólo lectura correcta.
- `npm.cmd run verify:competitive-publication` — consulta de sólo lectura correcta; no había organizaciones publicadas en la base inspeccionada.

No se modificaron competencias reales durante la validación. La prueba de persistencia contra MongoDB real queda pendiente de ejecutar únicamente cuando se configure una base de integración aislada.
