# Validación del despliegue en Render (issue #51)

- **Fecha:** 2026-12-08
- **Responsable:** José Avila (director del proyecto)
- **URL web:** https://tracecore-web.onrender.com
- **URL API:** https://tracecore-api.onrender.com
- **Origen:** Blueprint `render.yaml` sobre la rama `develop` (PR #46)

## Qué se verificó

| Verificación | Resultado |
|---|---|
| Blueprint aplicado: `tracecore-db`, `tracecore-api`, `tracecore-web` | OK |
| Migraciones y seed con PostGIS en Render Postgres (plan free) | OK, sin necesidad del plan B (Neon) |
| `npm run smoke` contra la URL pública | 7/7 OK: health, login de los 3 roles, envíos, dashboard, SPA |
| Login supervisor → panel con indicadores, gráficas y mapa del envío TC-0001 | OK |
| Login cliente → "Mis envíos" con TC-0001, TC-0002, TC-0003 | OK |
| Login operador (celular) → pantalla de registro | OK |
| Modo demo apagado en producción (sin aviso de demo, datos reales de la API) | OK |
| Errores de JavaScript en consola | Ninguno |
| Tiempo de login a pantalla de inicio (API ya despierta) | ~4-5 s |

## Capturas

- [Supervisor: panel](../capturas/2026-12-08-render-supervisor.png)
- [Supervisor: envío TC-0001 con mapa y línea de tiempo](../capturas/2026-12-08-render-supervisor-tc-0001.png)
- [Cliente: mis envíos](../capturas/2026-12-08-render-cliente.png)
- [Operador: registro en celular](../capturas/2026-12-08-render-operador.png)

Las capturas se tomaron automáticamente con Playwright contra la URL pública (Pillow) y las revisé yo.

## Observaciones

- Sin SMTP ni Firebase configurados: el correo queda pendiente y el push desactivado, como documenta `docs/deploy.md`.
- En el plan gratis la API se duerme sin tráfico: abrir la web unos minutos antes de la demo.
- La base gratis vence a los 30 días; después del 16 de diciembre poner `SEED_DEMO=false` y cambiar las contraseñas de demo.
