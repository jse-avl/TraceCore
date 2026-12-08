# Log de sesión · claude · API de envíos y rutas (HU-02)

- **Fecha:** 2026-12-08
- **Issue:** #2
- **Especificación recibida:** issue #2 (AC: AC-04, AC-05, AC-06, AC-53, AC-56), `docs/specs/` (business-rules, api, openapi, data-model, acceptance-criteria, test-plan).

## Comandos clave
- `TEST_DATABASE_URL=… npm test -w apps/api`
- consulta PostGIS de `ST_DistanceSphere` entre puntos consecutivos de cada ruta del seed.

## Resultado de pruebas
`npm run lint` y `npm test` en verde contra PostGIS real (24 pruebas de API + shared); AC-04, 05, 06, 53, 56 con pruebas, incluida creación concurrente de códigos y una prueba que valida que el seed cumple BR-07.

## Problemas y cómo se resolvieron
- El seed violaba BR-07 (Pacífico→Santiago 179 km, Santiago→David 163 km): se agregaron puntos intermedios.
- Un punto repetido en la ruta no se detectaba con el JOIN: validación explícita `PUNTO_REPETIDO`.
