# Motor competitivo — bloque 4

## Estado

El cuarto bloque extiende los motores de los bloques anteriores sin crear una segunda arquitectura. La configuración continúa separando participante, integrantes de equipo, capacidad de match/lobby, estrategia de generación, serie, puntuación, clasificación y progresión.

## Capacidades ejecutables

- Eliminación directa y Round Robin existentes.
- Grupos equilibrados con pertenencia canónica, jornadas y clasificación por grupo.
- Grupos conectados a bracket mediante `GROUP_RANK`, `GROUP_POSITION`, `PHASE_POSITION` y `BEST_GROUP_POSITION`.
- Doble eliminación con cuadro superior, cuadro inferior, BYEs, gran final y reset opcional condicionado.
- Lobbies de capacidad dinámica, incluyendo competidores individuales o equipos.
- Battle Royale con posiciones, eliminaciones, métricas permitidas y puntos calculados por backend.
- Puntuación acumulada/tabla de puntos mediante `CUMULATIVE_POINTS`, `POSITION_POINTS` o `BATTLE_ROYALE_POINTS`.

Un formato sólo pasa a `ENABLED` cuando sus reglas son ejecutables. La competencia histórica `POINTS_TABLE` continúa bloqueada si su configuración antigua no declara reglas acumulables inequívocas.

## Estructura y dependencias

`advanced-structure.service.ts` genera grupos, cruces, lobbies y doble eliminación. La pertenencia a grupos se representa como nodo canónico; los matches internos son derivados. Las referencias entre fases no usan nombres: usan `competitorKey`, match, fase, grupo y posición.

La validación rechaza fases inexistentes, ciclos, slots duplicados, referencias sin grupo, capacidades insuficientes y dependencias incompatibles. La publicación conserva idempotencia, versiones, `effectiveConfiguration`, lobbies, cuadro y dependencias.

## Resultados

`Match.result.entries` ahora admite `placement`, `eliminations`, `points` y métricas configuradas. El motor multi-competidor valida competidores existentes, posiciones únicas, resultados completos al confirmar, métricas permitidas y eliminaciones no negativas. Los resultados provisionales pueden estar incompletos.

Los standings agregan resultados binarios, posiciones, eliminaciones y puntos por fase o grupo. Una referencia a grupo no se resuelve mientras la posición tenga empate pendiente. Las correcciones revisan dependencias directas y dependencias de clasificación de la fase; si la fase posterior ya comenzó, se bloquean.

## Integración

- Se agregó `GET /judge/competitive-capabilities`.
- El organizador visual muestra formatos avanzados habilitados por backend y referencias de grupo/fase.
- Resultados permite registrar posiciones y eliminaciones en lobbies.
- El catálogo público muestra matches multi-competidor y standings por `competitorKey`.
- Se preservan adaptadores `sideA`/`sideB` únicamente para matches binarios.
- Las fechas se almacenan en UTC y se presentan en America/Guayaquil.

No se instaló React Flow ni se inició el rediseño visual definitivo del organizador.

## Verificación

- `npm.cmd run typecheck` — correcto.
- `npm.cmd test` — correcto: 8 archivos, 38 pruebas correctas y 1 omitida por no existir base Mongo de integración.
- `npm.cmd run test:integration` — mantiene la prueba de escritura/concurrencia preparada y omitida sin `MONGODB_TEST_URI` y `MONGODB_TEST_DATABASE`.
- `npm.cmd run build` y `npm.cmd run frontend:build` — correctos; Vite conserva advertencias no bloqueantes de salida y tamaño del bundle.
- `npm.cmd run audit:competitive-foundations` — correcto en sólo lectura: 14 torneos, 0 organizaciones y 0 matches; 1 estado legacy detectado.
- `npm.cmd run verify:competitive-publication` — correcto en sólo lectura: 0 organizaciones publicadas y 0 verificaciones de versión activas.
- Las auditorías usan un intento y timeout de 5 segundos, y siempre cierran MongoDB.

No se usaron competencias reales para pruebas destructivas ni se escribieron datos en MariaDB.
