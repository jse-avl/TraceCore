# Sesión: despliegue público en Render (#45)

**Especificación recibida:** publicar TraceCore gratis (Render con Blueprint preferido); migraciones y seed idempotentes al desplegar; SMTP por variables sin SendGrid y push FCM por variable base64, ambos tolerantes a ausencia; CORS, `VITE_API_URL`, `JWT_SECRET`, `NODE_ENV=production`, demo apagado; guía `docs/deploy.md`; `npm run smoke -- <url>`. Sin secretos en el repo.

## Pasos clave
- Leí AGENTS.md, skills, `config.js`, `alertas/*`, el runner de migraciones/seed y el cliente web (`VITE_API_URL`, `VITE_SOCKET_URL`).
- El plan gratis de Render no tiene `preDeployCommand`: el comando de inicio (`apps/api/scripts/arrancar.js`) migra, siembra si `SEED_DEMO=true` y arranca. Los runners ya son idempotentes (tablas de control).
- Antes, sin SMTP el canal de correo usaba localhost:1025 y fallaba con reintentos; ahora en producción sin `SMTP_HOST` no se crea el canal y la alerta queda con el correo pendiente.
- `crearMensajeria` acepta `FCM_SERVICE_ACCOUNT_BASE64`; JSON inválido o rechazado por firebase-admin devuelve null con aviso.
- Smoke test en `apps/api/scripts/smoke.js` con `fetch` inyectable (reintentos por arranque en frío).

## Resultados
- `npm run lint`: sin errores. `npm test`: 0 fallos; 89 pruebas de la API se omiten localmente (necesitan `TEST_DATABASE_URL`) y corren en CI.
- `NODE_ENV=production vite build` de la web: correcto.

## Problemas
- `npm ci` modificó finales de línea de `apps/mcp/src/server.js` (CRLF); lo revertí con `git checkout`.
- No se pudo probar contra Render (sin cuenta); queda como verificación humana descrita en `docs/deploy.md`.
