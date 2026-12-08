# Log de sesión · Panel del supervisor (#11) · relevo de Antigravity

**Agente:** Claude (Claude Sonnet 5.5) · **Dirigido por:** José Avila · **Fecha:** 2026-12-08

## Contexto
Antigravity agotó su cuota de uso. Rama creada desde `feature/12-ux-sistema-diseno` (PR #26); se fusionó `feature/10-portal-cliente`
(PR #36) para reutilizar `DetalleEnvio` (UX-S4). Mientras esos PR no estén en `develop`, el diff de este PR los incluye.

## Especificación recibida
HU-09 / AC-28 (dashboard), AC-29 (bandeja de alertas), AC-30 (crear envío con QR); `GET /dashboards/resumen` y `/demoras` (PR #32),
`GET/PATCH /alertas` (PR #31), `GET /informes` (PR #33), sala Socket.IO `supervision` (PR #29).

## Pasos clave
1. Rama desde #12, merge de `origin/develop` (conflictos en `package.json`, `vite.config.js`, `ai-log.md`, lockfile: se conservaron ambos lados).
2. `npm install chart.js qrcode` y `-D @testing-library/user-event` en `apps/web`.
3. Páginas del supervisor, servicio con respaldo demo, lógica pura `tablero.js`, hook `useTiempoRealSupervisor`.
4. Pruebas: 27 en verde. Chart.js no funciona en jsdom (sin canvas): `Grafica` se sustituye en `src/test/setup.jsx` (renombrado desde `setup.js` para admitir JSX).
5. Verificación visual con Chromium/Playwright (Vite :5180, mock :3000): dashboard 1920×1080 y 360×800, alertas antes/después, QR, informes (descarga PDF), detalle.

## Problemas y soluciones
- La prueba existente de navegación renderizaba el dashboard con Chart.js real y fallaba en jsdom: el mock de `Grafica` pasó a la configuración global de pruebas.
- Vite dejó de responder al cambiar de rama y reinstalar dependencias: se relanzó el servidor.

## Pendiente / no verificado
- Sin API real: los endpoints se simularon con un mock basado en `openapi.yaml`; los PDF/Excel descargados eran bytes de prueba.
- La API no expone listado de clientes (el formulario pide el UUID) ni "entregas por día" (UX-S1).
- Impresión física del QR no probada (solo la hoja de estilos `@media print`).
