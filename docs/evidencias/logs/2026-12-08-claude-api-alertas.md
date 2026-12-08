# Log de sesión · claude · API de alertas y persistencia desde el motor de reglas (HU-19)

- **Fecha:** 2026-12-08
- **Issue:** #7
- **Especificación recibida:** issue #7 (AC: AC-47, AC-48, AC-03, AC-53), `docs/specs/` (business-rules, api, openapi, data-model, acceptance-criteria, test-plan).

## Comandos clave
- `TEST_DATABASE_URL=… npm test` (raíz)

## Resultado de pruebas
`npm run lint` y `npm test` en verde contra PostGIS real: 109 pruebas de API en total; AC-47, AC-48, AC-03, AC-53 (alertas).

## Problemas y cómo se resolvieron
- El UPDATE con `$2` usado como enum y como texto daba «inconsistent types deduced for parameter $2»: se tipó con `::estado_alerta`.
