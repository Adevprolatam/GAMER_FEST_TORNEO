# Despliegue actual en cPanel

MariaDB ya no se conecta desde el backend principal. El servicio de MariaDB debe desplegarse desde la carpeta hermana `MariaDB-Service`.

## Variables del MariaDB Service

```text
NODE_ENV=production
APP_BASE_PATH=/registrations-service
DB_HOST=<host MariaDB proporcionado por cPanel>
DB_PORT=3306
DB_NAME=biznetiq_gamerfest
DB_USER=<usuario de solo lectura>
DB_PASSWORD=<contraseña>
SERVICE_API_KEY=<clave compartida con Render>
```

## cPanel Node.js Selector

```text
Application root: gamerfest-mariadb-service
Application URL: /registrations-service
Startup file: app.cjs
Node.js: 22
```

Instalación:

```bash
cd ~/gamerfest-mariadb-service
npm ci --omit=dev
```

## Comprobaciones

```text
https://gamerfestespel.com/registrations-service/api/v1/internal/health/live
https://gamerfestespel.com/registrations-service/api/v1/internal/health/ready
```

Las rutas de datos exigen `Authorization: Bearer <SERVICE_API_KEY>`. La clave debe ser la misma en Render y cPanel. El servicio solo ejecuta consultas parametrizadas de lectura y no expone SQL arbitrario.
