# 2026-12-08 - claude - e2e-playwright

## Especificación recibida
Issue #18 (HU-17): e2e Playwright en `e2e/`, job en CI, flujo principal del outcome, mapeo a AC y matriz de quality.md, reporte HTML en `docs/evidencias/pruebas/`. AC-45.

## Comandos clave
- `git checkout -B feature/18-e2e-playwright origin/develop` (el worktree arrancó en el commit inicial, sin código).
- `npm install` (workspace `e2e`), `npx playwright install chromium`.
- `npm run e2e` (varias iteraciones), `npm run lint`, `npm test`.

## Resultado
- Final tras fusionar develop (#28 correo, #30 push, #33 informes): 15 pruebas pasan, ninguna omitida. Latencia evento→portal cliente ~0,1 s; correo de la alerta en Mailpit en ~4 s.
- Mailpit local en puertos 51025/58025 (compose con proyecto `tracecore-e2e`); en CI, servicio `axllent/mailpit` en 1025/8025.

## Problemas y resolución
- `vite preview` hereda el proxy de `server.proxy`, así que se mantienen los puertos 3000 (API) y 5173 (web).
- El acceso a una pantalla de otro rol no redirige: muestra "Acceso restringido (403)"; la prueba verifica eso.
- La PWA preselecciona el primer punto de control de la ruta; el rechazo BR-11 apareció antes que BR-08 hasta elegir COL-FZ (último punto visitado).
- Cuerpo de error real de la API: `{ error: { codigo, mensaje, alerta_id } }`.
- La cámara falsa de Chromium transmite un y4m con el QR de TC-0001 y la ruta real de jsQR lo decodifica.
- Sin verificar: el job de CI (se confirma al abrir el PR).
