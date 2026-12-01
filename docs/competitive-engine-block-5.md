# GamerFest Tournament Studio - bloque 5

## Alcance implementado

Este bloque rediseña el flujo de organización del juez sobre el motor competitivo existente. No crea un segundo motor ni altera la publicación oficial de resultados.

### 5A. Contrato de capacidades

`GET /judge/competitive-capabilities` ahora entrega, además de `status`, `description` y `supports`, los dominios `generation`, `organization`, `publication`, `results`, `classification`, `progression` y `scheduling`. El frontend usa el estado del servidor para habilitar o bloquear la generación.

### 5B. Asistente de competición

El paso de formato del asistente activo ya presenta los formatos soportados por el motor: eliminación directa, liga, grupos, grupos y eliminatoria, doble eliminación, Battle Royale y tabla de puntos. Se conserva el guardado como borrador y la validación posterior del servidor.

### 5C. Tournament Studio

`public/frontend/judge-organizer.jsx` incorpora:

- cabecera de estado, acciones de borrador y publicación;
- indicador de capacidades por dominio;
- tira de fases y vistas de estructura, grupos/lobbies, bracket, agenda y clasificación;
- capa SVG de conexiones basada en los `edges` persistidos por el motor;
- panel de participantes basado en la respuesta real del backend;
- arrastre HTML5 hacia slots y alternativa por selección/clic para teclado o touch;
- undo/redo local del borrador, sin tocar resultados oficiales;
- inspector contextual para estado y horario local de cada nodo;
- vista previa de nodos y conexiones existentes;
- estados vacíos honestos cuando el backend no tiene datos o endpoint suficiente.

### 5D-5H. Estructuras especializadas, publicación y responsive

Las vistas filtran los nodos persistidos por tipo, fase, lobby y bracket. Los grupos, lobbies, doble eliminación y referencias de clasificación no se inventan en el navegador. El guardado mantiene `expectedVersion`; la publicación sigue pasando por la validación y el control de conflictos existentes.

Se añadieron tokens visuales, estados de foco, contraste, responsive para paneles colapsables, reducción de movimiento y una agenda explícita en zona horaria `America/Guayaquil`. La propuesta automática de agenda no se simula: queda pendiente de un endpoint de disponibilidad real para salas y jueces.

## Decisión de interacción

Se evaluó agregar React Flow o dnd-kit. El proyecto no tenía esas dependencias y el modelo actual ya entrega nodos posicionados, edges y persistencia propia. Para este bloque se mantuvo HTML5 drag-and-drop, reforzado con selección por clic, botón de asignación y navegación por teclado. La decisión evita duplicar el modelo de grafo o introducir una dependencia sin una necesidad demostrada; puede revisarse cuando exista zoom/pan persistente o conexiones editables por usuario.

## Verificación ejecutada

- `npm.cmd run typecheck` - PASS.
- `npm.cmd run build` - PASS en la validación previa del bloque y debe repetirse después de cambios backend.
- `npm.cmd run frontend:build` - PASS; Vite deja avisos conocidos sobre `build.outDir` y el tamaño del chunk.
- `npm.cmd test` - PASS: 8 archivos, 38 pruebas; 1 prueba Mongo aislada omitida por falta de esa base.
- `npm.cmd run test:integration` - PASS: 1 prueba; 1 prueba Mongo aislada omitida por falta de esa base.
- `git diff --check` - PASS, con advertencias de normalización LF/CRLF del repositorio.

No se declara aceptación visual final porque en esta sesión no hubo un navegador automatizado conectado ni una captura del dashboard autenticado. El build confirma compilación y el código sirve la nueva UI, pero la equivalencia visual debe revisarse en el flujo real del juez.
