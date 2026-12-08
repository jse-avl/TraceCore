# Bitácora de uso de IA

Registro de cada tarea realizada con agentes (ver `skills/ai-log/SKILL.md`). Una entrada por tarea/PR, la más reciente arriba. Los extractos de sesión viven en `docs/evidencias/logs/`.

## Plantilla

```markdown
## <fecha ISO> · <issue/PR> · <título>
- **Agente / modelo:** <claude|antigravity|opencode> (<modelo>)
- **Dirigido por:** José Avila
- **Prompt / objetivo:** <resumen de la instrucción>
- **Qué hizo el agente:** <cambios>
- **Verificación:** <pruebas, lint, revisión humana>
- **Decisiones y correcciones humanas:** <ajustes hechos por el humano o "ninguna">
- **Evidencias:** <enlaces a docs/evidencias/…>
- **PR:** #<n>
```

## 2026-12-08 · PR #37 · Correcciones del bot Calidad: escrituras reales y sin cifras inventadas (relevo de Antigravity)
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca.
- **Dirigido por:** José Avila
- **Prompt / objetivo:** atender los bloqueantes de Calidad: `crearEnvio` y `actualizarAlerta` simulaban éxito y el dashboard mostraba cifras inventadas; usar `GET /clientes` y `GET /dashboards/entregas-por-dia` del backend (rama `feature/38-clientes-entregas-dia`).
- **Qué hizo el agente:** `crearEnvio` y `actualizarAlerta` llaman a la API y fallan si falla (sin código TC falso ni cambios en memoria); lecturas con respaldo demo solo en desarrollo, con aviso global; en producción el dashboard muestra error con "Reintentar"; selector de clientes por nombre en envíos e informes; gráfica de entregas por día (barras apiladas a tiempo/tarde). Fix: la pantalla de envíos leía `{datos}` de `crearEnvio`.
- **Verificación:** 46 pruebas web en verde (producción 5xx, PATCH/POST que fallan, QR del código devuelto por la API); lint. Sin verificar en navegador tras el cambio ni contra la API real: `/clientes` y `/entregas-por-dia` se simularon según el contrato de esa rama; `/informes` depende de #33.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-correcciones-calidad-frontend.md)
- **PR:** #37

## 2026-12-08 · #11 · Panel del supervisor: dashboards Chart.js, alertas, envíos con QR e informes (relevo de Antigravity)
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca. **Relevo de Antigravity**, que agotó su cuota de uso; se partió de `feature/12-ux-sistema-diseno` (sistema de diseño de Antigravity, sin reescribirlo) y se fusionó `feature/10-portal-cliente` para reutilizar `DetalleEnvio` en UX-S4.
- **Dirigido por:** José Avila
- **Prompt / objetivo:** panel del supervisor (HU-09, AC-28..30): dashboards Chart.js de envíos activos, entregas a tiempo, alertas abiertas y demoras por punto de control con la API del PR #32, bandeja de alertas, creación de envíos con QR y exportación de informes del PR #33.
- **Qué hizo el agente:** `DashboardPage` (tarjetas + gráficas de barras de demoras y anillo de cumplimiento, refresco por la sala `supervision`), `AlertasPage` (filtros, reconocer, resolver), `EnviosPage` (tabla filtrable, crear envío, QR imprimible con `qrcode`), `InformesPage` (filtros, vista previa y descarga PDF/Excel), `supervisorService` con respaldo demo, `tablero.js` (lógica pura) y pruebas.
- **Verificación:** lint y pruebas en verde (AC-28, AC-29, AC-30, AC-38..40 en capa de UI; Chart.js se sustituye por un marcador en jsdom). Verificado en Chromium (Playwright) contra un servidor mock de API + Socket.IO basado en `openapi.yaml`: dashboard a 1920×1080 (proyector) y 360×800, reconocer/resolver alertas (el dashboard pasa a 0 abiertas), crear envío con QR, vista previa y descarga de informe, detalle con mapa. No se probó contra la API real ni con archivos PDF/Excel reales (el mock devuelve bytes de prueba), ni la impresión física del QR.
- **Decisiones y correcciones humanas:** ninguna todavía. Pendiente de decisión: la API no tiene listado de clientes, por lo que el formulario pide el UUID del cliente; y la gráfica "entregas por día" de UX-S1 no tiene endpoint, por eso se muestra el anillo de cumplimiento.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-panel-supervisor.md), [dashboard proyector](evidencias/capturas/2026-12-08-11-supervisor-dashboard-proyector-1920.png), [dashboard móvil](evidencias/capturas/2026-12-08-11-supervisor-dashboard-movil-360.png), [alertas antes](evidencias/capturas/2026-12-08-11-supervisor-alertas-antes.png), [alertas después](evidencias/capturas/2026-12-08-11-supervisor-alertas-despues.png), [envío con QR](evidencias/capturas/2026-12-08-11-supervisor-envio-qr.png), [informes](evidencias/capturas/2026-12-08-11-supervisor-informes.png), [detalle de envío](evidencias/capturas/2026-12-08-11-supervisor-detalle-envio.png)
- **PR:** #37

## 2026-12-08 · PR #36 · Correcciones del bot Calidad: sin datos ficticios en producción (relevo de Antigravity)
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca.
- **Dirigido por:** José Avila
- **Prompt / objetivo:** atender el bloqueante de Calidad: `conRespaldo` devolvía envíos y GeoJSON demo ante 5xx, red o 404 sin código.
- **Qué hizo el agente:** `conRespaldo` pasó a `config/modoDemo.js` y solo devuelve demo con `DEV`/`VITE_MODO_DEMO=true`; en producción la lista y el detalle muestran el error con "Reintentar"; aviso visible "Modo demostración". No bloqueantes: aviso si `suscribir` responde `ok:false` y cierre de sesión ante `connect_error` NO_AUTENTICADO.
- **Verificación:** 33 pruebas web en verde (casos de producción 5xx/red/404, reintento, ack rechazado, token vencido); lint. Sin verificar en navegador tras el cambio.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-correcciones-calidad-frontend.md)
- **PR:** #36

## 2026-12-08 · #10 · Portal del cliente: mapa Leaflet y línea de tiempo en vivo (relevo de Antigravity)
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca. **Relevo de Antigravity**, que agotó su cuota de uso; se partió de su rama `feature/12-ux-sistema-diseno` y se reutilizó su sistema de diseño sin reescribirlo.
- **Dirigido por:** José Avila
- **Prompt / objetivo:** portal del cliente (HU-08, AC-25..27): mapa OpenStreetMap con la ruta, los puntos y la posición actual, y línea de tiempo en tiempo real por Socket.IO, consumiendo el GeoJSON de rastreo (PR #27) y los eventos del PR #29.
- **Qué hizo el agente:** servicio de rastreo con respaldo demo, lógica pura de seguimiento (`seguimiento.js`), hook `useSeguimientoEnvio` (carga, Socket.IO, resuscripción y recuperación con `historial?desde=` al reconectar, AC-63), componentes `MapaEnvio` (Leaflet), `LineaTiempo` y `DetalleEnvio` (reutilizable por el supervisor), y lista de envíos enlazada al detalle.
- **Verificación:** lint y pruebas en verde (incluye AC-25, AC-26, AC-27 y AC-63 con un socket simulado). Verificado en navegador (Chromium con Playwright) contra un servidor mock de API + Socket.IO basado en `openapi.yaml`, en puerto 5180: mapa con teselas OSM, línea de tiempo, y un evento emitido por el servidor aparece sin recargar. No se probó contra la API real (sus PR aún no están en `develop`) ni con teselas sin internet.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-portal-cliente.md), [lista de envíos](evidencias/capturas/2026-12-08-10-cliente-mis-envios-escritorio.png), [detalle escritorio](evidencias/capturas/2026-12-08-10-cliente-detalle-mapa-escritorio.png), [detalle móvil 360 px](evidencias/capturas/2026-12-08-10-cliente-detalle-movil-360.png), [actualización en vivo](evidencias/capturas/2026-12-08-10-cliente-actualizacion-en-vivo.png)
- **PR:** #36

## 2026-12-08 · PR #26 · Correcciones del bot Calidad: respaldo demo solo en desarrollo (relevo de Antigravity)
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca; relevo de Antigravity (sin cuota).
- **Dirigido por:** José Avila
- **Prompt / objetivo:** atender el bloqueante de Calidad: el login demo con `tracecore123` estaba activo en producción.
- **Qué hizo el agente:** `config/modoDemo.js` (`demoPermitido`: solo `import.meta.env.DEV` o `VITE_MODO_DEMO=true`; `conRespaldo` solo para lecturas); `loginRequest` ya no cae a demo en producción; se descartan tokens `.demo` guardados; el acceso rápido demo solo se muestra si está permitido y el aviso "Modo demostración: datos ficticios" es visible; un 401 de la API cierra la sesión (no bloqueante de Calidad).
- **Verificación:** lint y 15 pruebas web en verde, con casos de producción (API caída, 503, token demo, login sin acceso demo, 401). No se repitió la verificación en navegador.
- **Decisiones y correcciones humanas:** ninguna todavía. Pendiente documentar el riesgo XSS del JWT en `localStorage`.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-correcciones-calidad-frontend.md)
- **PR:** #26

## 2026-12-08 · #12 · Sistema de diseño y navegación por rol (UX)
- **Agente / modelo:** antigravity (Gemini 4 Hydrogen), despachado por el coordinador de Orca
- **Dirigido por:** José Avila
- **Prompt / objetivo:** implementar el sistema de diseño, primitivos UI, autenticación JWT con respaldo demo y rutas protegidas por rol (`AC-33`, `RNF-08`, `ux-ui.md`) en `apps/web`.
- **Qué hizo el agente:** creó tokens CSS (`tokens.css`, `global.css`), componentes UI accesibles (≥ 44 px, contraste AA), `AuthContext` con decodificación JWT y respaldo demo (`001_demo.sql`), `AppShell` responsivo (360 px móvil / escritorio) y `RutaProtegida` por rol; agregó pruebas unitarias de `AC-33`.
- **Verificación:** `npm run lint`, `npm test` (7 pruebas web en verde) y `npm run build -w apps/web` en verde; verificado en navegador a 360×800 y 1280×800 sin desbordamiento horizontal ni errores de consola.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-antigravity-ux-sistema-diseno.md), [captura login 360 px](evidencias/capturas/2026-12-08-12-login-360.png), [captura operador 360 px](evidencias/capturas/2026-12-08-12-operador-360.png), [captura supervisor escritorio](evidencias/capturas/2026-12-08-12-supervisor-escritorio.png)
- **PR:** pendiente de número (rama `feature/12-ux-sistema-diseno`)

## 2026-12-08 · #16 · Servidor MCP de TraceCore
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca. Relevo de OpenCode, que se detuvo por límite de uso.
- **Dirigido por:** José Avila
- **Prompt / objetivo:** Servidor MCP de TraceCore (issue #16).
- **Qué hizo el agente:** Servidor MCP (SDK oficial, stdio) con consultar_envio, listar_alertas y generar_informe sobre la API REST, aprovechando api.js y config.js que dejó OpenCode sin commit; errores con token enmascarado; README con la conexión a Claude Desktop.
- **Verificación:** npm run lint y npm test en verde (10 pruebas en apps/mcp con un cliente MCP en memoria y una API simulada según openapi.yaml). Se verificó el arranque real por stdio con un cliente del SDK. No se probó contra la API real (aún no integrada) ni dentro de Claude Desktop.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-mcp-tracecore.md)
- **PR:** ver PR de la issue #16

## 2026-12-08 · PR #20 · Correcciones del bot QA
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca
- **Dirigido por:** José Avila
- **Prompt / objetivo:** corregir los hallazgos del bot QA (AC, BR-04/AC-11, escenarios por regla, OpenAPI y precedencia, CI con PostGIS, runner de migraciones, dependencias).
- **Qué hizo el agente:** AC-67..71 y ajustes a AC-11/12/44/55/56/65; precedencia y 400 vs 422 en business-rules; OpenAPI con 200/400/403; `packages/shared` sincronizado; `db:migrate`/`db:seed` con tablas de control; CI con PostGIS, cobertura y build; `.dockerignore`, bcryptjs, zod 4 y vitest 5; «Dado» en todos los AC.
- **Verificación:** migración y seed probados en PostGIS real (idempotentes); lint, pruebas con cobertura y `vite build` en local. Quedan 3 avisos moderados de npm audit (transitivas de vite-plugin-pwa). e2e sigue pendiente en #18.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-correcciones-qa.md)
- **PR:** #20

## 2026-12-08 · PR #20 · Correcciones del bot Calidad (ISO 29148/25010/29119)
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca
- **Dirigido por:** José Avila
- **Prompt / objetivo:** atender los cambios pedidos por el bot Calidad: IDs RF/RNF, matriz de trazabilidad y checklist ISO 25010, AC de seguridad y rendimiento, plan de pruebas ISO 29119, y correcciones menores de business-rules.
- **Qué hizo el agente:** RF-01..11 y RNF-01..11 en outcome.md; nuevo `quality.md`; AC-49..66 y ajustes a AC-09, 10, 13, 14, 19, 34, 35; test-plan reescrito; columnas `notificada_*` en alertas para medir RNF-02; business-rules con alcance y tipo de alerta por regla; issues #1, #2, #3, #4, #6, #13, #14, #16 y #17 actualizadas.
- **Verificación:** `npm run lint` y `npm test` en verde; revisión cruzada de que cada BR tiene AC. No se ejecutaron las pruebas no funcionales (solo se definieron).
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-correcciones-calidad.md)
- **PR:** #20

## 2026-12-08 · feature/0-fundacion · Fundación del repositorio
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca
- **Dirigido por:** José Avila
- **Prompt / objetivo:** crear monorepo, especificaciones, backlog en GitHub (labels, milestone, issues por agente), convenciones de commits, skills y carpeta de evidencias.
- **Qué hizo el agente:** esqueleto de `apps/api`, `apps/web`, `apps/mcp`, `packages/shared`; `docker-compose.yml`; CI; specs en `docs/specs/`; migración y seed PostGIS; `AGENTS.md` y `skills/`; backlog de issues.
- **Verificación:** `npm run lint` y `npm test` en verde en local; revisión humana pendiente en el PR.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-fundacion.md)
- **PR:** #20
