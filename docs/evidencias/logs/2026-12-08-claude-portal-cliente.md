# Log de sesión · Portal del cliente (#10) · relevo de Antigravity

**Agente:** Claude (Claude Sonnet 5.5) · **Dirigido por:** José Avila · **Fecha:** 2026-12-08

## Contexto
Antigravity agotó su cuota de uso tras abrir los PR #26 (#12) y #35 (#9). Esta rama parte de `feature/12-ux-sistema-diseno`
para reutilizar `tokens.css`, `global.css`, `Card`, `Badge`, `AlertBanner`, `EmptyState` y el `AppShell` por rol.

## Especificación recibida
HU-08 / AC-25 (mapa OSM con ruta, puntos y posición actual), AC-26 (línea de tiempo), AC-27 (actualización en vivo);
`GET /envios/{codigo}/rastreo` (PR #27), `GET /envios/{codigo}/historial?desde=`, Socket.IO `evento.registrado` y
`envio.estado_cambiado` (PR #29), reconexión según AC-63.

## Pasos clave
1. `git checkout -b feature/10-portal-cliente feature/12-ux-sistema-diseno`; `npm install leaflet socket.io-client -w apps/web`.
2. Lógica pura en `services/seguimiento.js`, servicio con respaldo demo, hook con Socket.IO y componentes de mapa/línea de tiempo.
3. Pruebas: `npx vitest run` → 17 en verde antes del merge con `develop`.
4. Verificación visual: servidor mock (Express + Socket.IO, fuera del repo) en :3000, Vite en :5180 (5173 podía estar ocupado),
   Chromium con Playwright a 1366×800 y 360×760. Un `POST` al mock simuló al operador y el evento apareció en vivo.
5. Merge de `origin/develop` (conflictos en `package.json`, `vite.config.js`, `ai-log.md` y lockfile resueltos conservando ambos lados).

## Problemas y soluciones
- Git Bash convirtió `/cliente` en una ruta de Windows al pasar la URL al script de capturas: se pasó sin barra inicial.
- Los iconos por defecto de Leaflet fallan con bundlers: se usaron `circleMarker` y un `divIcon` propio.

## Pendiente / no verificado
- No se probó contra la API real (sus PR no estaban en `develop`). La API aún no expone un endpoint para el cliente de preferencias de avisos (fuera de AC-25..27).
