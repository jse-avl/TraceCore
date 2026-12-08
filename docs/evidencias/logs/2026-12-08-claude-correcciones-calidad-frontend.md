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

## #36
- `conRespaldo` central y gateado; error con "Reintentar"; aviso de demo; ack `ok:false` de `suscribir`; `connect_error` NO_AUTENTICADO cierra sesión.
- Pruebas: `src/test/portalProduccion.test.jsx`. Se agregó `@testing-library/user-event` como devDependency.

## #37
- Escrituras (`crearEnvio`, `actualizarAlerta`) sin respaldo; lecturas con demo solo en DEV y aviso global (`EVENTO_DEMO_ACTIVO` → badge del AppShell).
- Nuevos: `listarClientes` (GET /clientes), `obtenerEntregasPorDia` (GET /dashboards/entregas-por-dia) y `GraficaEntregasDia`.
- Pruebas: `panelSupervisor.test.jsx` reescrito con una API simulada con estado (46 en total, verde).
