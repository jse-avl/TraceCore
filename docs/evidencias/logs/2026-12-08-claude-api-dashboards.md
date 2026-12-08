# Log de sesión · claude · API de dashboards (HU-10)

- **Fecha:** 2026-12-08
- **Issue:** #8
- **Especificación recibida:** issue #8 (AC: AC-31, AC-32, AC-53 (dashboards)), `docs/specs/` (business-rules, api, openapi, data-model, acceptance-criteria, test-plan).

## Comandos clave
- `TEST_DATABASE_URL=… npm test` (raíz)

## Resultado de pruebas
`npm run lint` y `npm test` en verde contra PostGIS real (114 pruebas de API); datos de prueba con cifras calculadas a mano (66,7 % a tiempo; demoras 90 y 10 min).

## Problemas y cómo se resolvieron
- Mi primera expectativa de demora estaba mal calculada (el código era correcto); se corrigió la prueba.
- Interpretación: «a tiempo» = entregado en o antes de la ETA; las entregas sin ETA no cuentan; si no hay ninguna el porcentaje es null.
