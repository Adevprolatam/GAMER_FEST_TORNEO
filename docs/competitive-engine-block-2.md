# Motor competitivo: bloque 2

Este bloque incorpora el flujo nuevo de organización sin reemplazar el flujo legado.

## Alcance implementado

- Configuración estructurada versionada y compatible con la configuración antigua.
- Generación determinista de `SINGLE_ELIMINATION` y `ROUND_ROBIN`.
- Eliminación directa para 2, 3, 7, 8 y 16 competidores; los BYE no crean partidas jugables independientes.
- Liga de una o dos vueltas mediante `format.legs`.
- Asignaciones manuales con `competitorKey` estable para jugadores y equipos.
- Validación de slots, capacidad, participantes seleccionados, duplicados, dependencias, ciclos y configuración vigente.
- Compilación de nodos a documentos `Match` con dependencias `fromNodeId` y posteriormente `fromMatchId`.
- Publicación con versión esperada, `publicationRunId`, estados `PENDING/OFFICIAL/SUPERSEDED` y protección de partidas `IN_PROGRESS/FINISHED`.
- Transacción MongoDB cuando está disponible; protocolo recuperable explícito si el servidor no soporta transacciones.
- Integración mínima del organizador React existente; no se añadió React Flow ni se rediseñó el canvas.

## Endpoints

- `POST /judge/competitions/:competitionId/organization/structure`
- `POST /judge/competitions/:competitionId/organization/validate`
- `PUT /judge/competitions/:competitionId/organization`
- `POST /judge/competitions/:competitionId/organization/publish`
- `GET /judge/competitions/:competitionId/organization/publication`
- `POST /judge/competitions/:competitionId/organization/reconcile`

La ruta antigua `POST /judge/competitions/:competitionId/generate` sigue disponible para datos antiguos sin `competitiveConfiguration`. Para una competición con configuración estructurada responde `LEGACY_GENERATE_REQUIRES_ORGANIZATION_FLOW`.

## Bloqueos deliberados

`DOUBLE_ELIMINATION`, `GROUPS`, `GROUPS_AND_BRACKET`, `BATTLE_ROYALE`, `POINTS_TABLE` y formatos personalizados quedan reconocidos pero no ejecutables. `POINTS_TABLE` no se modifica automáticamente: el motor lo rechaza y la interfaz muestra el estado bloqueado.

## Verificación

- `npm.cmd run typecheck`: correcto.
- `npm.cmd run build`: correcto.
- `npm.cmd run frontend:build`: correcto, con avisos existentes de `outDir` y tamaño de bundle.
- `npm.cmd test`: 4 archivos, 23 pruebas correctas.
- `npm.cmd run test:integration`: 1 prueba de integración aislada correcta.
- `npm.cmd run verify:competitive-foundations`: índices inspeccionados y transacción MongoDB read-only soportada por Atlas.
- `npm.cmd run audit:competitive-foundations`: lectura actual sin organizaciones ni matches persistidos; mantiene una competición `POINTS_TABLE` en `OPEN` sin tocarla.

Las pruebas de motor son de contrato e integración aislada. No se afirmó una publicación autenticada end-to-end ni una revisión visual automatizada en navegador.
