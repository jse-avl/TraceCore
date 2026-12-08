# Despliegue público gratuito (Render)

Objetivo: tener TraceCore en una URL pública y gratis para la demo del 16 de diciembre, con pocos clics y sin tocar el código. Todo está descrito en el Blueprint [`render.yaml`](../render.yaml).

## Por qué Render

| Necesidad | Render (plan gratis) |
|---|---|
| API Node con Socket.IO (WebSocket) | Web service: WebSocket funciona sin configurar nada |
| Web (Vite) con rutas de SPA | Static site con `rewrite /* → /index.html` |
| PostgreSQL con PostGIS | Render Postgres admite `CREATE EXTENSION postgis` (lo hace la migración 001) |
| Todo desde un solo archivo | Blueprint (`render.yaml`): un clic crea los tres recursos |
| Sin tarjeta de crédito | Los tres recursos tienen plan gratis |

Alternativas descartadas: Vercel/Netlify no alojan un servidor con WebSocket persistente; Fly.io y Railway piden tarjeta; Neon/Supabase solo cubren la base de datos (Neon queda como plan B, ver abajo).

### Límites del plan gratis (léelos antes de la demo)

- **Arranque en frío:** la API se duerme tras 15 min sin tráfico y tarda **~50–60 s** en despertar. La web estática no se duerme.
- **Base de datos gratis:** Render la **elimina a los 30 días** de creada (avisa por correo). Crea el Blueprint pocos días antes del 16 de diciembre, o usa el plan B de Neon (no caduca).
- 750 horas/mes de instancia gratis por cuenta (alcanza para un servicio encendido todo el mes).

## Pasos en el navegador (José)

1. **Cuenta:** entra a <https://render.com> → *Get Started* → regístrate con **GitHub** (no pide tarjeta). Autoriza el acceso al repo `jse-avl/TraceCore` cuando lo pida.
2. **Blueprint:** *New +* → *Blueprint* → elige el repo `jse-avl/TraceCore` y la rama (`main` tras el merge de `develop`) → *Connect*. Render lee `render.yaml` y lista: `tracecore-db`, `tracecore-api`, `tracecore-web`.
3. **Variables que Render pide** (las marcadas `sync: false`; todas son opcionales, puedes dejarlas vacías y completarlas luego en *Environment* de `tracecore-api`):

   | Variable | Qué poner | De dónde sale |
   |---|---|---|
   | `SMTP_HOST` | `smtp-relay.brevo.com` (Brevo) o `smtp.gmail.com` (Gmail) | ver *Correo* abajo |
   | `SMTP_USER` | login SMTP de Brevo, o tu correo de Gmail | ver *Correo* |
   | `SMTP_PASS` | clave SMTP de Brevo, o contraseña de aplicación de Gmail | ver *Correo* |
   | `SMTP_FROM` | remitente verificado, p. ej. `TraceCore <tu-correo@dominio>` | el mismo correo verificado en Brevo/Gmail |
   | `FCM_SERVICE_ACCOUNT_BASE64` | JSON de Firebase en base64 | ver *Push* |

   `JWT_SECRET` lo **genera Render**; `DATABASE_URL` viene de la base creada; `NODE_ENV=production`, `CORS_ORIGINS`, `PORTAL_URL` y `VITE_API_URL` ya están en el Blueprint. No escribas secretos en el repo.
4. *Apply* / *Deploy Blueprint*. La primera vez tarda 5–10 min (instala dependencias y compila la web). La API migra y siembra sola al arrancar.
5. **URLs esperadas:**
   - Web: `https://tracecore-web.onrender.com`
   - API: `https://tracecore-api.onrender.com` (salud: `/health`)

   Si Render te dice que un nombre ya existe, se le añade un sufijo (p. ej. `tracecore-web-x1y2`). En ese caso corrige, en *Environment*, `CORS_ORIGINS` y `PORTAL_URL` (URL del web) en `tracecore-api`, y `VITE_API_URL` (`<URL de la API>/api/v1`) y `VITE_SOCKET_URL` (`<URL de la API>`) en `tracecore-web`; pulsa *Manual Deploy → Deploy latest commit* en la web (las `VITE_*` se fijan al compilar).

## Qué hace el arranque (migraciones y seed)

`npm run start:prod -w apps/api` (`apps/api/scripts/arrancar.js`) corre en cada arranque:

1. Aplica las migraciones pendientes (tabla `schema_migrations`; crea `postgis` y `pgcrypto`).
2. Si `SEED_DEMO=true`, aplica el seed (tabla `schema_seeds`): 3 usuarios, puntos de control, rutas y envíos de demo.
3. Inicia la API.

Es **idempotente**: reiniciar o redeplegar no duplica datos. Si la migración falla, la API no arranca y el deploy se muestra en rojo con el error en *Logs*. **Si la URL se queda publicada después del 16 de diciembre, pon `SEED_DEMO=false` y cambia las contraseñas de los usuarios de demo (`tracecore123` es pública): los usuarios ya sembrados se quedan en la base.**

## Correo (sin SendGrid)

La API envía alertas por SMTP con las variables `SMTP_*`. **Sin `SMTP_HOST` en producción la API arranca igual** y las alertas quedan guardadas con el correo **pendiente** (`notificada_correo_en` vacío); se verán en el panel, solo no llegará el mail. Al configurar SMTP después, las alertas pendientes se envían solas.

**Opción A: Brevo (gratis, 300 correos/día, recomendada)**
1. Cuenta en <https://www.brevo.com> → *SMTP & API* → *SMTP* → copia el *login* y genera una *clave SMTP*.
2. *Senders* → verifica un remitente (tu correo).
3. En Render: `SMTP_HOST=smtp-relay.brevo.com`, `SMTP_PORT=587`, `SMTP_USER=<login>`, `SMTP_PASS=<clave SMTP>`, `SMTP_FROM=<remitente verificado>`.

**Opción B: Gmail con contraseña de aplicación**
1. Activa la verificación en dos pasos en tu cuenta Google.
2. <https://myaccount.google.com/apppasswords> → crea una contraseña de aplicación (16 letras).
3. En Render: `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_SECURE=false`, `SMTP_USER=<tu gmail>`, `SMTP_PASS=<contraseña de aplicación>`, `SMTP_FROM=<tu gmail>`.

Nota: los destinatarios son los correos de los clientes del seed (`@tracecore.test`, inexistentes). Para ver un correo real en la demo, cambia el email del usuario cliente en la base o crea un cliente con tu correo.

## Push (Firebase Cloud Messaging)

La API usa `firebase-admin` con credenciales en variable de entorno. **Sin credenciales el push queda desactivado** (aviso en el log) y no rompe nada.

1. <https://console.firebase.google.com> → crea un proyecto (plan Spark, gratis).
2. ⚙ *Configuración del proyecto* → *Cuentas de servicio* → *Generar nueva clave privada* → se descarga un `.json`. **No lo subas al repo.**
3. Conviértelo a base64 en una sola línea:
   - PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("clave.json"))`
   - Linux/macOS: `base64 -w0 clave.json`
4. Pega el resultado en `FCM_SERVICE_ACCOUNT_BASE64` (Render → `tracecore-api` → *Environment*) y guarda: Render reinicia la API. (`FCM_PROJECT_ID` es opcional; por defecto se usa el `project_id` del JSON.) Borra el `.json` local cuando termines.

## Plan B: base de datos en Neon

Si Render no permitiera `postgis` o quieres que la base no caduque a los 30 días:
1. <https://neon.tech> → proyecto gratis → en *SQL Editor* ejecuta `CREATE EXTENSION IF NOT EXISTS postgis;`.
2. Copia la *connection string* (con `?sslmode=require`).
3. En `render.yaml` quita el bloque `databases:` y cambia `DATABASE_URL` a `sync: false`; al crear el Blueprint pega la cadena de Neon. (Si ya lo creaste, solo edita `DATABASE_URL` en *Environment*.)

## Antes de la demo: despertar la API

El primer acceso tras 15 min de inactividad tarda ~1 min. **10 minutos antes de la demo**:

```bash
curl -s https://tracecore-api.onrender.com/health      # repite hasta ver {"status":"ok",...}
npm run smoke -- https://tracecore-api.onrender.com     # espera el arranque y verifica todo
```

Durante la demo, mantén una pestaña con la web abierta (el socket mantiene la API despierta mientras haya tráfico) y haz login con cada rol al menos una vez.

## Verificación

1. **Salud:** `https://tracecore-api.onrender.com/health` → `{"status":"ok","servicio":"tracecore-api"}`.
2. **Web:** abre `https://tracecore-web.onrender.com` (debe cargar el login; recargar en una subruta no da 404).
3. **Login por rol** (contraseña de todos: `tracecore123`, solo con `SEED_DEMO=true`):
   - `supervisor@tracecore.test` → dashboard, alertas, envíos, informes.
   - `operador@tracecore.test` → escaneo QR y registro de eventos.
   - `cliente@tracecore.test` → portal con sus envíos y el mapa.
4. **Flujo principal:** como supervisor crea un envío y abre su QR; como operador registra un evento de punto de control; como cliente ve el avance en vivo (Socket.IO) en el portal; como supervisor ve la alerta si se rompe una regla.
5. **Smoke automático:** `npm run smoke -- https://tracecore-api.onrender.com --web https://tracecore-web.onrender.com` comprueba `/health` (con reintentos por el arranque en frío), login de los 3 roles, `GET /envios`, `GET /dashboards/resumen` y que la web sirve la SPA. Termina con código 0 si todo pasa. Con otra contraseña: `SMOKE_PASSWORD=...`.

## Solución de problemas

- **Deploy rojo con "JWT_SECRET es obligatorio":** no se generó la variable; en *Environment* pulsa *Generate* o pon un valor largo aleatorio.
- **El login falla con error de red/CORS:** `CORS_ORIGINS` debe ser exactamente el origen del web (sin barra final, con `https://`).
- **La web llama a `/api/v1` en su propio dominio (404):** `VITE_API_URL` faltaba al compilar; corrígela y haz *Manual Deploy* de la web.
- **Sin usuarios de demo:** `SEED_DEMO` no era `true` en el primer arranque; ponla en `true` y reinicia (el seed es idempotente).
- **La API tarda en responder:** arranque en frío, ver arriba.
