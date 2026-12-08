# Log de sesión · claude · API de rastreo e historial (HU-05)

- **Fecha:** 2026-12-08
- **Issue:** #5
- **Especificación recibida:** issue #5 (AC: AC-17, AC-18 (y base de AC-63)), `docs/specs/` (business-rules, api, openapi, data-model, acceptance-criteria, test-plan).

## Comandos clave
- `TEST_DATABASE_URL=… node --test apps/api/test/rastreo.test.js`

## Resultado de pruebas
`npm run lint` y pruebas contra PostGIS real: 5 pruebas de rastreo (AC-17, AC-18, aislamiento por cliente, rol operador 403, `desde`).

## Problemas y cómo se resolvieron
- `historial?desde=` devolvía de nuevo el último evento visto: Postgres guarda microsegundos y el JSON solo milisegundos. Se compara con `date_trunc('milliseconds', …)`.
- Un error de comillas al editar con sed rompió el módulo; se corrigió con una edición dirigida.
