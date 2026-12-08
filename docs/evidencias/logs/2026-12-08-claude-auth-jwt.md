# Log de sesión · claude · Autenticación JWT con roles (HU-01)

- **Fecha:** 2026-12-08
- **Issue:** #1
- **Especificación recibida:** issue #1 (AC: AC-01, AC-02, AC-03, AC-49..52), `docs/specs/` (business-rules, api, openapi, data-model, acceptance-criteria, test-plan).

## Comandos clave
- `docker run postgis/postgis:16-3.4` (puerto 5433 porque 5432 estaba ocupado) con migración y seed montados.
- `TEST_DATABASE_URL=postgres://tracecore:tracecore@localhost:5433/postgres npm test -w apps/api`
- `npm run lint`

## Resultado de pruebas
`npm run lint` y `npm test` en verde con PostGIS real (postgis/postgis:16-3.4): migración 001 y seed aplicados sin errores; AC-01, 02, 03, 49, 50, 51, 52 con pruebas automatizadas. AC-53 (403 por rol en rutas de supervisor) se completa en las issues que crean esas rutas (#2, #7, #8) con la misma matriz.

## Problemas y cómo se resolvieron
- El puerto 5432 estaba ocupado por otro contenedor: se usó 5433 y la variable `TEST_DATABASE_URL`.
- `node --test` ejecutaba el helper como prueba: se movió a `apps/api/testing/`.
- La prueba de límite de login necesitó un limitador propio por prueba para no interferir con las demás.
