# Diagnóstico TLS

- Servidor: `11.4.13-MariaDB-cll-lve-log`.
- `have_ssl`: `YES`; `ssl_ca`, `ssl_cert` y `ssl_key`: vacíos.
- Conector: MariaDB Connector/Node.js `3.5.5`.
- Configuración: `ssl: true`, sin `rejectUnauthorized: false`.
- Resultado: conexión exitosa mediante Zero-Configuration SSL.
- TLS negociado: `TLSv1.3`.
- Cifrado: `TLS_AES_256_GCM_SHA384`.

La conexión fue verificada con `SHOW SESSION STATUS LIKE 'Ssl_cipher'` y `SHOW SESSION STATUS LIKE 'Ssl_version'`. No se modificaron certificados, usuarios, permisos ni datos.
