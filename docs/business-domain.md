# Análisis del dominio

## Hechos confirmados

- Participantes/autenticación: `users` y tablas de roles/permisos.
- Juegos: `juegos`, con 12 registros.
- Inscripciones individuales: `inscripciones_individuales`, relacionadas por `user_id` e `id_juego`.
- Inscripciones grupales: `inscripciones_grupales`, relacionadas por `id_equipo` e `id_juego`.
- Equipos: `equipos`, relacionados con usuario creador y juego.
- Estados: `inscrito`, `asistido`, `cancelado`; pagos: `verificado`, `pendiente`, `cancelado`.
- Cupos: `juegos.max_participantes`.
- Pagos: `comprobantes_pago` y campos de comprobante en inscripciones.

Una inscripción individual se obtiene uniendo `inscripciones_individuales.id_juego = juegos.id` y `user_id = users.id`. Una grupal se obtiene uniendo `inscripciones_grupales.id_juego = juegos.id` y `id_equipo = equipos.id`.

Como candidato inicial de inscripción válida se puede filtrar `estado = 'inscrito'` y revisar `estado_pago`; la obligatoriedad de pago verificado requiere confirmación funcional.
