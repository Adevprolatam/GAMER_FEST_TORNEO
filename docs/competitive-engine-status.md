# Estado del motor competitivo

## Alcance verificado

- Las competiciones del juez se resuelven por `competitionId` y se relacionan con el videojuego mediante `gameId`.
- El listado del juez filtra las competiciones del videojuego seleccionado; no reutiliza el videojuego previamente activo.
- Las asignaciones, los participantes organizados y los enfrentamientos están protegidos por la asignación real del juez.
- La organización persistida utiliza `TournamentParticipantModel` y la generación rechaza participantes que no pertenezcan a esa competición.
- Se generan actualmente formatos `SINGLE_ELIMINATION` y `ROUND_ROBIN`.
- La generación utiliza `defaultMatchConfig.bestOf` y, en eliminación directa, los `phaseOverrides` soportados por el modelo (`BO1`, `BO3`, `BO5`).
- Los resultados tienen confirmación, versión optimista, corrección con motivo y auditoría.
- La planificación manual valida solapamientos de participantes, dependencias de rondas, salas habilitadas, reservas y jueces asignados.
- La API pública filtra los campos internos de jueces, salas, reservas y correcciones.
- La clasificación pública usa los puntos configurados en la competición y contempla victorias, empates y derrotas.

## Capacidades aún no habilitadas

- No se generan todavía `DOUBLE_ELIMINATION`, `GROUPS`, `GROUPS_AND_BRACKET` ni `POINTS_TABLE`. El backend rechaza estos formatos en el generador y la interfaz no ofrece una acción de generación para ellos.
- No existe todavía un calculador declarativo completo para criterios de puntuación personalizados; se conserva el motor de scoring existente.
- La planificación implementada es manual desde el listado de enfrentamientos. No hay todavía planificador automático, vista previa global ni calendario completo.
- La interfaz de creación del juez sigue siendo un asistente compacto; la separación completa de seis pasos puede evolucionar sin cambiar el contrato persistido.
- La asignación de participantes se guarda con operaciones separadas y debe migrarse a una transacción Mongo cuando el despliegue requiera atomicidad estricta.
- La corrección de resultados y la propagación al siguiente encuentro requieren una transacción única para garantizar atomicidad completa en caso de fallo intermedio.
- No se ejecutó una prueba E2E autenticada ni una revisión visual automatizada en navegador en este entorno.

## Validación de esta revisión

- `npm.cmd run build`: correcto.
- `npm.cmd run frontend:build`: correcto; Vite mantiene avisos de configuración de `outDir` y tamaño de bundle, no errores de compilación.
- `npm.cmd test`: correcto, 1 archivo y 3 pruebas.
- `node --check dist/server.js`: correcto.
- `npm.cmd start`: el proceso queda escuchando en el puerto 3000 y sirve el bundle actual.
- `GET /api/v1/health/live`: 200.
- `GET /api/v1/health/ready`: 503 en la última comprobación por `querySrv ETIMEOUT` de MongoDB Atlas y MariaDB remoto no disponible; no se considera un fallo de la lógica del motor.

