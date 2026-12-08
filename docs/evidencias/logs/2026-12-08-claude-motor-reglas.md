# Log de sesión · claude · Motor de reglas de validación BR-01…BR-16 (HU-04)

- **Fecha:** 2026-12-08
- **Issue:** #4
- **Especificación recibida:** issue #4 (AC: AC-10..16, AC-57..60 (motor); AC-61 parcial), `docs/specs/` (business-rules, api, openapi, data-model, acceptance-criteria, test-plan).

## Comandos clave
- `TEST_DATABASE_URL=… node --test apps/api/test/reglas.test.js apps/api/test/motor.postgis.test.js`
- `npm run lint`

## Resultado de pruebas
`npm run lint` y `npm test` en verde: 38 pruebas unitarias del motor (positivas, negativas y de borde por BR) y 10 pruebas contra PostGIS real con el seed. La prueba de propiedades de 200 eventos (AC-61/NFT-09) queda en #3, donde existe la persistencia.

## Problemas y cómo se resolvieron
- Interpretación de BR-01: EN_ADUANA solo existe en rutas internacionales, pero es opcional (no obligatoria), porque el seed tiene una ruta internacional sin punto de aduana.
- BR-09: eventos casi simultáneos en el mismo punto darían velocidades absurdas por ruido GPS; se ignoran desplazamientos < 500 m (umbral `velocidad_dist_min_m`).
- Una prueba mía fallaba porque un evento en el mismo instante que el previo a 30 km sí viola BR-09; se corrigió el escenario.

- Tras el merge de develop (PR #20) el bot QA había fijado la precedencia de reglas (`PRECEDENCIA_REGLAS` en `packages/shared`) y que BR-15 por punto inactivo es 403 (inexistente → 404): el motor ahora toma el orden de esa constante y hay una prueba que comprueba que cubre exactamente las reglas implementadas y varios casos de múltiples violaciones.
