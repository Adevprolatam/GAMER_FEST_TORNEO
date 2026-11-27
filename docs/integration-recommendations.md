# Recomendaciones de integración

1. Mantener MariaDB Connector/Node.js 3.5.5 o superior y `ssl: true`.
2. Usar un usuario externo de solo lectura y mantener credenciales fuera del repositorio.
3. Sincronizar juegos e inscripciones mediante las claves confirmadas.
4. Identificar `created_at`/`updated_at`; si no bastan, usar snapshots o hashes sin PII.
5. Mapear explícitamente los enums `estado` y `estado_pago`.
6. No asumir que `max_participantes` equivale a cupos disponibles sin confirmar la regla grupal.
