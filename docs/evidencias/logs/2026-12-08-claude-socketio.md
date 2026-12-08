# Log de sesión · claude · Tiempo real con Socket.IO (HU-06)

- **Fecha:** 2026-12-08
- **Issue:** #6
- **Especificación recibida:** issue #6 (AC: AC-19, AC-20, AC-63), `docs/specs/` (business-rules, api, openapi, data-model, acceptance-criteria, test-plan).

## Comandos clave
- `NFT_SALIDA=docs/evidencias/pruebas/2026-12-08-nft01-latencia-socketio.json node --test apps/api/test/tiempo-real.test.js`

## Resultado de pruebas
`npm run lint` verde y 9 pruebas de Socket.IO contra PostGIS real. NFT-01 (AC-19): 20 repeticiones, máximos: emitido_en − recibido_en = 288 ms, recepción − 201 = −1 ms (el socket llega antes que la respuesta HTTP), extremo a extremo = 296 ms (criterio < 60 s; objetivo interno < 2 s). NFT-04 (AC-63): 3/3 eventos recuperados tras el corte, 0 duplicados.

## Problemas y cómo se resolvieron
- Un test esperaba BR-03 donde el motor responde BR-01 (de RECOLECTADO a ENTREGADO): se corrigió el test.
- Para la prueba de reconexión con 3 eventos válidos se añadió un reloj adelantable a la app de prueba (en vez de insertar filas por SQL).

- Sugerencias de Calidad en #29 (aplicadas): CORS por `CORS_ORIGINS`, revalidación del token al unirse a sala y al vencer, y `alerta.creada` con texto para cliente. Pruebas nuevas en `tiempo-real.test.js`.
