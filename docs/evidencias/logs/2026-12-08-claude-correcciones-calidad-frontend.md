# Log de sesión · Correcciones de Calidad en el frontend (#26, #35, #36, #37)

**Agente:** Claude (Claude Sonnet 5.5) · **Dirigido por:** José Avila · **Fecha:** 2026-12-08

Causa común: el respaldo demo estaba activo en producción. Política nueva (`config/modoDemo.js`): solo con `import.meta.env.DEV`
o `VITE_MODO_DEMO=true`, con aviso visible; en producción se muestra el error con reintento. Las escrituras nunca usan respaldo.

## #26
- `loginRequest` no cae a demo en producción; tokens `.demo` guardados se descartan; acceso rápido demo oculto; 401 cierra sesión.
- Pruebas: `src/test/modoDemo.test.jsx` (8). Se usó `vi.stubEnv('DEV', false)` para simular producción.
- Se hizo merge de `origin/develop` (conflictos de `package.json`, `vite.config.js`, `ai-log.md` y lockfile resueltos conservando ambos lados).

## Pendiente / no verificado
- No se repitió la verificación en navegador de #26; el riesgo XSS del JWT en `localStorage` queda por documentar.

## #35
- `enviarEventoApi` (estricta) para la cola; `registrarEventoEnvio` sin éxito simulado; reintentable = red, 5xx, 401/403/408/429; rechazo definitivo solo 422 BR-xx; orden por `registrado_en`; `operador_id` por ítem.
- Pruebas: `src/test/colaFiabilidad.test.js` (11). Suite: 34 en verde (con `--pool=threads --no-file-parallelism` por saturación de CPU).
- `packages/shared`: `punto_control_id` usa `z.guid()` (zod 4 rechaza los UUID de la semilla con `.uuid()`).

## #35 (puntos de control desde la API)
- `GET /rutas` entrega la ruta del envío con sus puntos (lat, lng, radio_m) y no hace falta otro endpoint; `obtenerPuntosDeRuta` (demo) se reemplazó por `obtenerRutaConPuntos`.
- Pruebas: `src/test/puntosControlApi.test.jsx` (4). Suite: 38 en verde.

## #36
- `conRespaldo` central y gateado; error con "Reintentar"; aviso de demo; ack `ok:false` de `suscribir`; `connect_error` NO_AUTENTICADO cierra sesión.
- Pruebas: `src/test/portalProduccion.test.jsx`. Se agregó `@testing-library/user-event` como devDependency.

## #37
- Escrituras (`crearEnvio`, `actualizarAlerta`) sin respaldo; lecturas con demo solo en DEV y aviso global (`EVENTO_DEMO_ACTIVO` → badge del AppShell).
- Nuevos: `listarClientes` (GET /clientes), `obtenerEntregasPorDia` (GET /dashboards/entregas-por-dia) y `GraficaEntregasDia`.
- Pruebas: `panelSupervisor.test.jsx` reescrito con una API simulada con estado (46 en total, verde).
