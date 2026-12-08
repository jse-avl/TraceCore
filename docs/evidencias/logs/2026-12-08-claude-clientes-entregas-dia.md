# Log de sesión · claude · Endpoints de apoyo al panel: clientes y entregas por día (HU-20)

- **Fecha:** 2026-12-08
- **Issue:** #38
- **Especificación recibida:** issue #38 (AC: AC-72, AC-73, AC-53), `docs/specs/` (business-rules, api, openapi, data-model, acceptance-criteria, test-plan).

## Comandos clave
- `TEST_DATABASE_URL=… npm test` (raíz)

## Resultado de pruebas
`npm run lint` y pruebas contra PostGIS real: 4 pruebas nuevas (AC-72, AC-73, 400, 403) y pruebas de esquemas en shared.

## Problemas y cómo se resolvieron
- Las fechas del gráfico dependen de la zona horaria: se fija America/Panama y las pruebas colocan las entregas a las 12:00 locales para no depender de la hora de ejecución.
