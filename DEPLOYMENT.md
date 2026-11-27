# Despliegue separado de GamerFest

La arquitectura final tiene dos servicios:

- Backend principal: Render, MongoDB Atlas, Cloudinary y cliente HTTPS de MariaDB.
- MariaDB Service: cPanel, acceso local de solo lectura a MariaDB.

## Backend principal en Render

Configura un Web Service Node.js 22 con:

```text
Build command: npm ci && npm run frontend:build && npm run build
Start command: npm start
```

Variables mínimas:

```text
NODE_ENV=production
APP_BASE_PATH=
CORS_ORIGINS=https://gamerfestespel.com
MARIADB_API_URL=https://gamerfestespel.com/registrations-service/api/v1/internal
MARIADB_API_KEY=<misma clave configurada en cPanel>
MONGODB_URI=<URI privada de MongoDB Atlas>
MONGODB_DATABASE=GamerFest
JWT_ACCESS_SECRET=<secreto de al menos 32 caracteres>
JWT_REFRESH_SECRET=<secreto de al menos 32 caracteres>
```

Agrega también las variables de Cloudinary y `SERVICE_API_KEY` si se usan las rutas administrativas existentes.

El proceso escucha en `0.0.0.0` y utiliza el puerto proporcionado por `PORT`.

## MariaDB Service en cPanel

Configura un Node.js App con:

```text
Node.js: 22
Application URL: /registrations-service
Startup file: app.cjs
```

Variables:

```text
NODE_ENV=production
APP_BASE_PATH=/registrations-service
DB_HOST=<host local indicado por cPanel>
DB_PORT=3306
DB_NAME=biznetiq_gamerfest
DB_USER=<usuario de solo lectura>
DB_PASSWORD=<contraseña>
SERVICE_API_KEY=<misma clave configurada en Render>
```

Instalación:

```bash
cd ~/gamerfest-mariadb-service
npm ci --omit=dev
```

Reinicia la aplicación desde cPanel.

## Verificación

```text
GET https://gamerfestespel.com/registrations-service/api/v1/internal/health/live
GET https://gamerfestespel.com/registrations-service/api/v1/internal/health/ready
GET https://<backend-render>/api/v1/health/ready
```

Las rutas de datos del servicio MariaDB requieren:

```http
Authorization: Bearer <SERVICE_API_KEY>
```

No se acepta SQL recibido desde HTTP. Las consultas están parametrizadas y limitadas a los casos de uso existentes.

## Diagnóstico y rollback

En cPanel:

```bash
cd ~/gamerfest-mariadb-service
npm run typecheck
npm run build
```

Si el servicio remoto no está disponible, el backend principal mantiene MongoDB activo y devuelve `503` solo para las operaciones que necesitan MariaDB. Para rollback, restaura el ZIP anterior de cada servicio y reinicia la aplicación correspondiente.
