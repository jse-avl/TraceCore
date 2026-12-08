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

## 2026-12-08 · #9 · PWA del operador: escaneo QR, GPS y cola sin conexión
- **Agente / modelo:** antigravity (Gemini 4 Hydrogen), despachado por el coordinador de Orca
- **Dirigido por:** José Avila
- **Prompt / objetivo:** implementar las pantallas móviles `UX-O2..UX-O5` para escaneo QR, captura GPS con aviso de precisión, explicación de rechazos `BR-xx` y cola sin conexión (`AC-21..AC-24`).
- **Qué hizo el agente:** agregó `EscanerQR` (`jsQR` + `BarcodeDetector` + código manual), `EscanearPage`, `RegistrarEventoPage`, `ColaOfflinePage`, `operadorService` (con motor demo de respaldo BR-01..BR-15) y `colaOffline`; escribió pruebas unitarias `operador.test.jsx` y `cola.test.js`.
- **Verificación:** `npm run lint`, `npm test` (13 pruebas web en verde) y `npm run build -w apps/web` en verde; verificado en navegador a 360×800 sin errores de consola.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-antigravity-pwa-operador.md), [escaneo QR](evidencias/capturas/2026-12-08-9-pwa-escanear-qr.png), [rechazo BR-08](evidencias/capturas/2026-12-08-9-pwa-rechazo-br08.png), [cola sin conexión](evidencias/capturas/2026-12-08-9-pwa-cola-offline.png)
- **PR:** pendiente (rama `feature/9-pwa-operador`)

## 2026-12-08 · PR #35 · Puntos de control del operador desde la API (sin datos demo en producción)
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca.
- **Dirigido por:** José Avila
- **Prompt / objetivo:** reemplazar los puntos de control demo de la pantalla de registro por la API real.
- **Qué hizo el agente:** `obtenerRutaConPuntos` usa `GET /rutas` (la API ya devuelve, por ruta, los puntos en orden con `punto_control_id`, `lat`, `lng` y `radio_m`; `GET /puntos-control` no es necesario) y completa `ruta_nombre` e `internacional` del envío. Sin API en producción: error con "Reintentar" y registro deshabilitado; el respaldo demo solo en desarrollo.
- **Verificación:** 38 pruebas web en verde (4 nuevas en `puntosControlApi.test.jsx`); lint. Sin verificar en navegador ni contra la API real. Nota: `GET /rutas` y `GET /puntos-control` existen en el código de la API pero no figuran en `docs/specs/openapi.yaml`.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-correcciones-calidad-frontend.md)
- **PR:** #35

## 2026-12-08 · PR #35 · Correcciones del bot Calidad: registro y cola offline fiables (relevo de Antigravity)
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca; relevo de Antigravity (sin cuota).
- **Dirigido por:** José Avila
- **Prompt / objetivo:** atender los 3 bloqueantes de Calidad: éxito simulado con la API caída, cola que marcaba sincronizado lo no enviado y 4xx que descartaban eventos válidos.
- **Qué hizo el agente:** `registrarEventoEnvio` ya no simula éxito (simulador solo en desarrollo); `enviarEventoApi` estricta, usada por la cola; red/5xx/401/403/408/429 dejan el evento pendiente (401/403 piden iniciar sesión y detienen el envío); solo un 422 BR-xx es rechazo definitivo; envío por `registrado_en`; `operador_id` en cada ítem. Además `eventoNuevoSchema` usa `z.guid()` porque zod 4 rechazaba los UUID de la semilla (`1000…`).
- **Verificación:** 34 pruebas web en verde (11 nuevas en `colaFiabilidad.test.js`); lint ejecutado. Sin verificar en navegador. Pendiente: los puntos de control de la pantalla de registro aún salen de datos demo.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-correcciones-calidad-frontend.md)
- **PR:** #35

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
- **PR:** #26 (rama `feature/12-ux-sistema-diseno`)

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
