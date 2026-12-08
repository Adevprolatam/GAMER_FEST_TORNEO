# Auditoría del motor competitivo GamerFest

Fecha de revisión: 2026-12-01

Esta matriz describe el estado real del motor después de la auditoría y de la implementación de la base genérica. `Compatible` significa que la estructura y el registro de resultados están cubiertos por contratos probados. `Parcial` significa que el modelo puede representar el caso, pero faltan reglas operativas o aceptación específica del reglamento. `Pendiente` significa que no se debe publicar como compatibilidad del juego sin una definición adicional.

| Caso de aceptación | Estado | Cobertura actual | Pendiente antes de declararlo compatible |
| --- | --- | --- | --- |
| Mortal Kombat XL | Parcial | Eliminación directa, equipos o individuales, BO1/BO3/BO5 y progresión de ganador | Reglas oficiales de rondas, desempate y sanciones del evento |
| Super Smash Bros. Ultimate | Parcial | Eliminación directa y resultados por unidades | Configuración de stocks, tiempo, desempate y orden de selección |
| Valorant | Parcial | Equipos, bracket, BO1/BO3/BO5 y resultados por mapas | Map veto, selección de mapa, pausas, sustituciones y resolución de mapas empatados |
| Clash Royale | Parcial | Serie por unidades y marcador acumulado | Formato exacto de coronas/duelos, desempates y composición del encuentro |
| Call of Duty Mobile | Parcial | Equipos, unidades y puntuación agregada | Orden de modos/mapas, veto y criterios de victoria del reglamento |
| Dragon Ball Sparking Zero | Parcial | Eliminación directa, unidades y resolución administrativa | Reglas de combate, selección de personajes y desempates del evento |
| FC 26 | Parcial | Resultado directo, puntuación agregada y límite de tiempo | Tiempo extra, penales, ida/vuelta y regla de gol/desempate definida por torneo |
| Free Fire | Parcial | Battle Royale multi-competidor, lobbies, posición y eliminaciones | Reglamento de puntuación completo, cantidad real de partidas y validación con roster elegible |
| King of Fighters | Parcial | Series BO1/BO3/BO5 y unidades registradas | Reglas de sets, orden de jugadores y límites del reglamento |
| Left 4 Dead 2 | Parcial | Equipos, encuentros y puntuación agregada | Modo/mapa, campañas, rounds y regla de empate específica |
| Fortnite | Parcial | Battle Royale, puntos por posición, eliminaciones sin límite y tabla acumulada | Completar manualmente posiciones faltantes y validar el reglamento vigente del evento |
| Cuarenta | Parcial | `TARGET_SCORE`, objetivos configurables, resultados superiores al objetivo, límite de tiempo y resolución arbitral | Regla de caída, empate, data adicional, no-show y acta del juez como reglas explícitas del torneo |

## Cambios genéricos implementados

- `Match.result` conserva `finishReason` y `resolutionReason` para distinguir resultado normal, objetivo alcanzado, límite de tiempo, unidad adicional, forfeit, descalificación y decisión arbitral.
- Las unidades pueden marcarse como `VOID`; no cuentan para victorias ni para puntuación agregada.
- Un objetivo configurable acepta alcanzar o superar el objetivo. No existe una regla fija de 38 ni otra cifra inventada.
- Un empate al límite de tiempo exige la salida configurada: mayor puntuación, unidad adicional o decisión arbitral.
- Las resoluciones administrativas requieren ganador y respetan las políticas configuradas.
- La configuración efectiva de fase/ronda incluye políticas de terminación congelables junto con match, scoring y clasificación.
- Los brackets respetan `MANUAL`, `RANDOM` y `REPRODUCIBLE_DRAW`; este último usa la semilla de la fase para repetir el mismo orden.
- La configuración de equipo puede declarar sustituciones y los momentos permitidos sin afectar configuraciones antiguas.

## Límites conocidos

- La capacidad de salas sigue siendo una reserva logística por `roomId`; todavía no existe un inventario genérico de consolas, PCs, mesas o recursos por encuentro.
- La asistencia y la descalificación de participantes existen en el estado del participante, pero aún deben conectarse a una resolución oficial de `Match.result` para completar el flujo de no-show.
- El backend calcula la puntuación de Battle Royale. La generación definitiva debe seguir usando participantes reales y elegibles; los cálculos basados en cupo son únicamente estimaciones.
- No se modificó la base externa de inscripciones.
- La compatibilidad visual móvil y la interacción de navegador requieren validación manual; la compilación no se considera prueba visual.

## Validación ejecutada

- Pruebas focalizadas de estructura y resultados: 24/24 aprobadas.
- Suite completa: 79 aprobadas, 1 omitida por dependencia de integración externa.
- TypeScript: `npm.cmd run typecheck` aprobado.
- Build frontend: `npm.cmd run frontend:build` aprobado; Vite mantiene avisos de chunk grande y de `outDir` compartido con la raíz pública.
