# Log de sesión · claude · Registro de eventos de punto de control (HU-03)

- **Fecha:** 2026-12-08
- **Issue:** #3
- **Especificación recibida:** issue #3 (AC: AC-07, 08, 09, 47, 54, 55, 61; AC-62 parcial), `docs/specs/` (business-rules, api, openapi, data-model, acceptance-criteria, test-plan).

## Comandos clave
- `TEST_DATABASE_URL=… npm test -w apps/api`
- `CARGA_SEGUNDOS=10 node apps/api/scripts/carga.js` (varias iteraciones)
- `docker stats`, medición de latencia `select 1` (3 ms por consulta en Docker/Windows).

## Resultado de pruebas
`npm run lint` y `npm test` en verde contra PostGIS real (90 pruebas de API). AC-07, 08, 09 (incluidos 8 reenvíos simultáneos), 10..16 vía HTTP, 47, 54, 55, 59, 61 (estático + prueba de propiedades con 200 eventos: 48 aceptados, 152 rechazados, 0 violaciones). AC-62: script listo y ejecutado localmente, pero la máquina estaba al 100 % de CPU (baseline /health: 156 rps), por lo que sus latencias no son representativas; el criterio queda pendiente de medir en CI (job `carga-ligera`, informativo). Sí se cumplió 0×5xx, 0 duplicados y 0 perdidos.

## Problemas y cómo se resolvieron
- El script de carga reveló que `GET /envios` devolvía miles de filas: se paginó (límite 100 por defecto, máx. 500).
- El primer diseño del contexto con `FOR UPDATE` dentro de la misma sentencia que lee los eventos fallaba con reenvíos simultáneos (el snapshot de READ COMMITTED se toma antes de esperar el bloqueo): se separó el bloqueo en su propia sentencia.
- `Promise.all` sobre un cliente de transacción generaba un aviso de pg; el contexto ahora es una sola consulta.
- Un error `terminating connection` al borrar la BD de prueba: se añadió `pool.on('error')` en el helper.
- El contador de 201 del script de carga usaba una variable global compartida entre conexiones: se pasó a `context` de autocannon.
