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

## Resumen y métricas

Todo el desarrollo ocurrió el **2026-12-08** (primer commit 10:33, último 18:14, hora local) con un director humano, un orquestador y tres agentes trabajadores. Métricas calculadas con `git log` y `gh` sobre `develop` con corte en el merge del PR #48 (`9d72f3d`, 18:14 del 2026-12-08), que incluye los PR #46, #48 y #52. Son las mismas cifras de la presentación (`docs/presentacion/`):

| Métrica | Valor |
|---|---|
| Commits totales en `develop` | 165 (76 sin merges, 89 merges incl. el inicial) |
| Commits `[agent:claude]` | 117 |
| Commits `[agent:antigravity]` | 3 |
| Commits `[agent:opencode]` | 1 |
| Commits `[agent:pillow]` (merges del orquestador, uno por PR salvo #52) | 25 |
| Commits humanos | 1 (`09ca613`, validación de Render, #52: sin `[human]` en el asunto, su cuerpo termina en «Por: José Avila») |
| Commits sin marca | 18 (merges entre ramas, el merge del PR #52 hecho en GitHub y el commit inicial) |
| PR fusionados | 26 (#20–#37, #39–#42, #44, #46, #48, #52), todos hacia `develop` |
| PR por agente | Claude 22 · Antigravity 2 (#26, #35) · OpenCode 1 (#24) · humano 1 (#52) |
| Revisiones del bot QA | 36 (26 APRUEBA, 9 CAMBIOS, 1 sin veredicto explícito) |
| Revisiones del bot Calidad | 36 (21 APRUEBA, 15 CAMBIOS) |
| Issues cerradas / abiertas | 24 cerradas (#1–#19, #38, #43, #45, #47, #51) · #49 (presentación) abierta |
| Pruebas unitarias y de integración | 277 (API 171, web 75, utilidades e2e 13, MCP 10, shared 8) |
| Pruebas e2e Playwright | 15 (+ 6 de capturas automáticas) |
| Cobertura de líneas | API 95,6 % · MCP 94,9 % |

Notas de método: «humano» es todo commit cuyo mensaje termina en «Por: José Avila» (con o sin `[human]`). Las revisiones se cuentan por el encabezado de cada reseña o comentario en los PR #20–#52 (`## QA …`, `Revisión QA …`, `## Revisión de calidad …`, `Calidad · …`), incluidas las re-revisiones de #48, sin contar las respuestas de Claude a los bots ni las aclaraciones; los bots publican con la cuenta del director, por lo que el autor no los distingue. «Commits por agente» usa la marca `[agent:x]` del asunto. El PR #50 (presentación) queda fuera del corte.

## Cronología por fase

| Fase | Qué pasó | Evidencia |
|---|---|---|
| Idea | Se parte de `TraceCore.md` (trazabilidad de mercancías). Se decide Nodemailer en lugar de SendGrid, FCM para push y agregar un servidor MCP. | [outcome](specs/outcome.md) |
| Requerimientos | Outcome, RF-01..11 y RNF-01..11 (ISO 29148), BR-01..16 y AC-01..77. El bot Calidad pidió IDs, trazabilidad y AC de seguridad/rendimiento. | [outcome](specs/outcome.md), [quality](specs/quality.md), [acceptance-criteria](specs/acceptance-criteria.md) |
| Backlog | Claude crea la fundación (#20): monorepo, labels, milestone «Entrega 16 dic» e issues por agente (HU-01..HU-20). | [log](evidencias/logs/2026-12-08-claude-fundacion.md) |
| UX/UI | Antigravity define el sistema de diseño y la navegación por rol (#12 → PR #26). | [ux-ui](specs/ux-ui.md) |
| Arquitectura | Diagrama original y `architecture.md` en la fundación; diagrama final y `cambios.md` al cierre. | [architecture](specs/architecture.md), [cambios](architecture/cambios.md) |
| Desarrollo | Auth → envíos → motor de reglas → eventos → rastreo → Socket.IO → alertas, dashboards, correo, push, informes, MCP (Claude); PWA del operador (Antigravity); Docker/CI (OpenCode); portal y panel (Claude, relevo de Antigravity). PR #21–#39. | entradas de abajo |
| Code review | Cada PR pasó por QA y Calidad; 24 revisiones pidieron cambios (9 de QA y 15 de Calidad) y se corrigieron con commits nuevos. | PR #20–#52 |
| Testing | Pruebas por PR contra PostGIS real; e2e Playwright (#18/PR #41), medición de RNF-01 (NFT-01) y carga ligera (NFT-03). | [pruebas](evidencias/pruebas) |
| Despliegue | Despliegue público gratuito en Render (`render.yaml`, [`docs/deploy.md`](deploy.md), #45/PR #46) y `docker compose up` con healthchecks y CI con PostGIS, Mailpit y e2e (#17/PR #24). | [AC-44](evidencias/pruebas/2026-12-08-ac44-docker-compose-up.md) |
| Feedback | Las capturas automáticas con la API real (PR #42) destaparon el defecto del nombre de usuario (#43/PR #44). | [log](evidencias/logs/2026-12-08-claude-fix-nombre-sesion.md) |
| Mejoras | Sugerencias de QA y Calidad (carrera en alertas, secreto de ejemplo en producción, CORS, BR-07 transaccional); documentación final (#47). | [sugerencias-qa](evidencias/logs/2026-12-08-claude-sugerencias-qa.md) |

## Incidentes y lecciones

1. **Límite de uso de OpenCode.** Se detuvo a mitad de #13, #14, #15 y #16 (correo, push, informes, MCP). Claude tomó el relevo reutilizando lo que había quedado sin commit (p. ej. `api.js` y `config.js` del MCP). Lección: tareas pequeñas y commits tempranos para que un relevo pueda continuar; las entradas lo dicen («relevo de OpenCode»).
2. **Límite de cuota de Antigravity.** Se quedó sin cuota tras la PWA del operador (#9) y el sistema de diseño (#12); Claude resolvió las correcciones de Calidad en los PR #26 y #35 y construyó el portal (#10) y el panel (#11). Lección: el contrato (openapi + shared) permitió cambiar de agente sin rehacer el diseño.
3. **Conflictos recurrentes en `docs/ai-log.md` y `CHANGELOG.md`.** Todos los PR añadían arriba en los mismos archivos, y las ramas apiladas (#12→#10→#11) se fusionaron entre sí. Resultado: merges manuales y algunas entradas con fragmentos desordenados (p. ej. #13 y #14 sin cuerpo completo, entradas duplicadas de #1 y #16) que se conservan tal cual abajo. Lección: una entrada por archivo o una sección por agente evitaría el conflicto.
4. **Hallazgos de QA que mejoraron el producto:** AC-11 incoherente con BR-04/05, BR-07 devolvía 400 en lugar de 422, OpenAPI incompleto, CI sin PostGIS ni cobertura, carrera en `PATCH /alertas` (ahora UPDATE condicional), BR-07 fuera de la transacción, falta de runner de migraciones.
5. **Hallazgos de Calidad que mejoraron el producto:** requisitos sin ID y sin trazabilidad (se creó `quality.md`), login demo `tracecore123` activo en producción, éxito simulado con la API caída y cola sin conexión que marcaba como enviado lo no enviado, cifras inventadas en el panel, `JWT_SECRET` de ejemplo aceptado en producción, CORS abierto, token no revalidado en WebSocket.
6. **Datos de demo escondían defectos.** Las capturas antiguas usaban datos demo; al automatizarlas con la API real aparecieron el nombre perdido al recargar (#43). Lección: evidencias siempre contra el sistema real.
7. **Verificación honesta.** Varias entradas registran lo que no se probó (FCM real sin credenciales, navegador tras un cambio). Se mantuvo para no embellecer resultados.
8. **Documentación desfasada.** `quality.md` y `test-plan.md` citaban archivos de prueba inexistentes; se corrigieron en #47 contra el código final.

## Entradas por tarea

Las entradas existentes se conservan sin cambios, la más reciente arriba.

## 2026-12-16 · #55 · Landing page pública
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca
- **Dirigido por:** José Avila
- **Prompt / objetivo:** landing pública en `/` para la entrega del curso: lema, problema, usuarios, funciones, capturas reales y botón de inicio de sesión.
- **Qué hizo el agente:** `LandingPage.jsx` y estilos con el sistema de diseño; `/` ya no redirige; botón "Ir a mi panel" con sesión; capturas en `apps/web/public`; prueba unitaria.
- **Verificación:** lint y pruebas de `apps/web` en verde; revisión en navegador en escritorio y celular.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-16-claude-landing.md), [escritorio](evidencias/capturas/2026-12-16-landing-escritorio.png), [celular](evidencias/capturas/2026-12-16-landing-celular.png)
- **PR:** pendiente de número

## 2026-12-08 · #53 · Retirar del repo el material de apoyo de la presentación
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca.
- **Dirigido por:** José Avila
- **Prompt / objetivo:** quitar del repo `guion-demo.md`, `preguntas-probables.md` y `generar.py` por decisión del director, sin reescribir historia.
- **Qué hizo el agente:** `git rm` de los tres archivos desde `develop` actualizado; nota de retiro en la entrada de #49 y en su log de sesión; sin enlaces rotos (`git grep`: solo menciones en texto, no enlaces). No se tocaron las cifras de las láminas.
- **Verificación:** `git grep` de los tres nombres y de `docs/presentacion`; CI del PR.
- **Decisiones y correcciones humanas:** el retiro es decisión de José Avila.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-retiro-material-presentacion.md)
- **PR:** #54

## 2026-12-08 · #49 · Presentación final en PowerPoint
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca.
- **Dirigido por:** José Avila
- **Prompt / objetivo:** presentación de ≤ 4 min y ≤ 5 láminas (arquitectura original y final, 4 entregables, AI log), con notas del orador, guion de demo y preguntas probables.
- **Qué hizo el agente:** `docs/presentacion/generar.py` (python-pptx) → `TraceCore.pptx` 16:9; `guion-demo.md`; `preguntas-probables.md`; vistas previas renderizadas con PowerPoint (COM) en `preview/`. Cifras tomadas de este ai-log, `entrega.md` y `docs/evidencias/pruebas`.
- **Verificación:** se revisó cada vista previa a ojo (sin desbordes ni solapes tras corregir el texto de la cinta de ciclo); notas ≈ 500 palabras en total. No se ejecutó la demo. Cifras regeneradas tras fusionar #48 y #52 en develop (git y gh) y alineadas con el resumen de métricas de este archivo (corte `9d72f3d`).
- **Decisiones y correcciones humanas:** el director decidió retirar del repo `generar.py`, `guion-demo.md` y `preguntas-probables.md` el 2026-12-08 (#53); quedan como material local de preparación. Lo descrito arriba se hizo y se conserva aquí como registro.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-presentacion.md), [vistas previas](presentacion/preview/)
- **PR:** #50

## 2026-12-08 · #47 · Documentación final (diagrama final, README, ai-log, CHANGELOG 1.0.0, entrega)
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca.
- **Dirigido por:** José Avila
- **Prompt / objetivo:** preparar los entregables de documentación de la guía del curso.
- **Qué hizo el agente:** `docs/architecture/arquitectura-final.drawio` y `.png` (el PNG se generó con Playwright desde un SVG porque no hay drawio CLI), `cambios.md`, README completo, métricas y cronología en este archivo, CHANGELOG 1.0.0, `docs/specs/README.md`, `docs/entrega.md`; rutas de pruebas de `quality.md` y `test-plan.md` corregidas.
- **Verificación:** lint y 277 pruebas unitarias/de integración en verde con PostGIS local; métricas de `git` y `gh`. No se ejecutaron e2e ni carga en esta tarea (se usan los resultados existentes). El conteo de revisiones QA/Calidad es aproximado (por encabezado).
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-docs-final.md), [diagrama final](architecture/arquitectura-final.png)
- **PR:** #48

## 2026-12-08 · #45 · Despliegue público gratuito en Render
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca
- **Dirigido por:** José Avila
- **Prompt / objetivo:** dejar la app lista para publicarse gratis en la demo del 16 de diciembre: Blueprint, migraciones y seed automáticos, correo SMTP y push por variables, smoke test y guía para José.
- **Qué hizo el agente:** `render.yaml` (API, web estática con rewrite SPA, Postgres); `apps/api/scripts/arrancar.js`; SMTP opcional en producción; credenciales FCM en base64 tolerantes a errores; `apps/api/scripts/smoke.js` (`npm run smoke`); `docs/deploy.md`; AC-74..77; CHANGELOG.
- **Verificación:** `npm run lint` y `npm test` en verde (las pruebas con PostgreSQL se omiten en local por no haber base); `vite build` de producción correcto. **No verificado:** el despliegue real en Render (requiere la cuenta de José) ni que Render Postgres gratis acepte `postgis`; el plan B (Neon) está documentado.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-deploy-render.md)
- **PR:** pendiente de número

## 2026-12-08 · #19 · Capturas automáticas por rol con la API real
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca.
- **Dirigido por:** José Avila
- **Prompt / objetivo:** `npm run capturas` que levanta el stack y guarda una captura de cada pantalla por rol (operador, cliente, supervisor; escritorio y celular) en `docs/evidencias/capturas/` con nombre `<fecha>-<rol>-<pantalla>.png`, con la API real y el seed; reemplazar las capturas antiguas con "mock API".
- **Qué hizo el agente:** `e2e/capturas.spec.js` (14 pantallas × 2 dispositivos = 28 PNG) sobre la misma infraestructura del #18; limpia las capturas automáticas previas en cada corrida; borra las 17 capturas antiguas con datos demo y deja sus enlaces del `ai-log` como texto.
- **Verificación:** `npm run capturas`: 6 pruebas pasan y generan 28 capturas, revisadas a ojo (datos reales, sin avisos de modo demo; la prueba falla si aparece "Modo demostración"). Lint y pruebas unitarias en verde. Dependía del PR #41 (rama fusionada aquí).
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-capturas-automaticas.md), capturas en `docs/evidencias/capturas/`
- **PR:** pendiente

## 2026-12-08 · #18 · Pruebas e2e con Playwright del flujo principal
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca.
- **Dirigido por:** José Avila
- **Prompt / objetivo:** e2e en `e2e/` con job en CI: login por rol, operador escanea QR con GPS simulado, cliente lo ve en vivo en < 1 min, evento incoherente rechazado (422) con alerta visible al supervisor, dashboard e informe; reporte HTML en `docs/evidencias/pruebas/`.
- **Qué hizo el agente:** workspace `e2e` con `playwright.config.js` que levanta la API real (base PostGIS migrada y sembrada) y el build de producción de la web (sin modo demo); QR real mediante cámara falsa de Chromium con un video y4m generado desde el código; pruebas `e2e/flujo-principal.spec.js`; utilidades con pruebas unitarias; job `e2e` en `ci.yml`; matriz de `quality.md` y `test-plan.md` actualizadas.
- **Verificación:** `npm run e2e`: 15 pasan (incluye exportación PDF/Excel del informe, #33, y el correo de la alerta visto en Mailpit, #28; se fusionó develop con ambos). Latencia observada del evento al portal del cliente: < 1 s. Lint y pruebas unitarias del workspace en verde. El job de CI aún no se había ejecutado al escribir esto.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-e2e-playwright.md), [reporte Playwright](evidencias/pruebas/playwright-report/index.html)
- **PR:** pendiente
## 2026-12-08 · #15 · Informes PDF y Excel
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca. Relevo de OpenCode, que se detuvo por límite de uso.
- **Dirigido por:** José Avila
- **Prompt / objetivo:** Informes PDF y Excel (issue #15).
- **Qué hizo el agente:** Módulo apps/api/src/informes: filtros validados con zod (fecha, ruta, cliente), consulta de envíos con resumen, PDF con PDFKit, Excel con ExcelJS y router GET /informes?formato=json|pdf|xlsx (auth y rol inyectables).
- **Verificación:** npm run lint y npm test en verde (8 pruebas nuevas). La consulta SQL se ejecutó manualmente contra PostGIS con el seed (3 envíos, filtro por fecha). El router no está montado en app.js: depende del middleware JWT de #1.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** log de la sesión no conservado en `evidencias/logs/`
- **PR:** ver PR de la issue #15

## 2026-12-08 · #14 · Push con Firebase Cloud Messaging
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca. Relevo de OpenCode, que se detuvo por límite de uso.


## 2026-12-08 · #13 · Correo de alertas con Nodemailer


## 2026-12-08 · #43 · Corrección: nombre de usuario perdido al recargar
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca.
- **Dirigido por:** José Avila
- **Prompt / objetivo:** corregir un defecto de la app hallado por las capturas automáticas (#19): tras recargar, el encabezado muestra "Usuario".
- **Qué hizo el agente:** `AuthContext` guarda el usuario del login y lo recupera al restaurar la sesión si coincide con el `sub` del token; se limpia al cerrar sesión o con token vencido.
- **Verificación:** 4 pruebas nuevas en `sesionNombre.test.jsx`; 75 pruebas web y lint en verde. No se probó en navegador contra la API tras el cambio.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-fix-nombre-sesion.md)
- **PR:** pendiente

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
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-panel-supervisor.md), dashboard proyector (captura antigua con datos demo, reemplazada por las automáticas del #19), dashboard móvil (captura antigua con datos demo, reemplazada por las automáticas del #19), alertas antes (captura antigua con datos demo, reemplazada por las automáticas del #19), alertas después (captura antigua con datos demo, reemplazada por las automáticas del #19), envío con QR (captura antigua con datos demo, reemplazada por las automáticas del #19), informes (captura antigua con datos demo, reemplazada por las automáticas del #19), detalle de envío (captura antigua con datos demo, reemplazada por las automáticas del #19)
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
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-portal-cliente.md), lista de envíos (captura antigua con datos demo, reemplazada por las automáticas del #19), detalle escritorio (captura antigua con datos demo, reemplazada por las automáticas del #19), detalle móvil 360 px (captura antigua con datos demo, reemplazada por las automáticas del #19), actualización en vivo (captura antigua con datos demo, reemplazada por las automáticas del #19)
- **PR:** #36
## 2026-12-08 · #9 · PWA del operador: escaneo QR, GPS y cola sin conexión
- **Agente / modelo:** antigravity (Gemini 4 Hydrogen), despachado por el coordinador de Orca
- **Dirigido por:** José Avila
- **Prompt / objetivo:** implementar las pantallas móviles `UX-O2..UX-O5` para escaneo QR, captura GPS con aviso de precisión, explicación de rechazos `BR-xx` y cola sin conexión (`AC-21..AC-24`).
- **Qué hizo el agente:** agregó `EscanerQR` (`jsQR` + `BarcodeDetector` + código manual), `EscanearPage`, `RegistrarEventoPage`, `ColaOfflinePage`, `operadorService` (con motor demo de respaldo BR-01..BR-15) y `colaOffline`; escribió pruebas unitarias `operador.test.jsx` y `cola.test.js`.
- **Verificación:** `npm run lint`, `npm test` (13 pruebas web en verde) y `npm run build -w apps/web` en verde; verificado en navegador a 360×800 sin errores de consola.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-antigravity-pwa-operador.md), escaneo QR (captura antigua con datos demo, reemplazada por las automáticas del #19), rechazo BR-08 (captura antigua con datos demo, reemplazada por las automáticas del #19), cola sin conexión (captura antigua con datos demo, reemplazada por las automáticas del #19)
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
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-antigravity-ux-sistema-diseno.md), captura login 360 px (captura antigua con datos demo, reemplazada por las automáticas del #19), captura operador 360 px (captura antigua con datos demo, reemplazada por las automáticas del #19), captura supervisor escritorio (captura antigua con datos demo, reemplazada por las automáticas del #19)
- **PR:** #26 (rama `feature/12-ux-sistema-diseno`)

- **PR:** pendiente de número (rama `feature/12-ux-sistema-diseno`)
## 2026-12-08 · Sugerencias de QA (carrera en alertas, entorno, BR-07, demoras)
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca
- **Dirigido por:** José Avila
- **Prompt / objetivo:** atender las sugerencias de QA tras aprobar la pila #21–#39.
- **Qué hizo el agente:** UPDATE condicional en `actualizarAlerta`; `.env.example` con `JWT_EXPIRA`/`LOGIN_*` y rechazo del secreto de ejemplo en producción; BR-07 dentro de la transacción; rango `desde`/`hasta` en `/dashboards/demoras`.
- **Verificación:** lint y tests en verde con PostGIS real (132 pruebas API).
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-sugerencias-qa.md)
- **PR:** ver PR de `feature/40-sugerencias-qa`

## 2026-12-08 · #38 · Endpoints de apoyo al panel: clientes y entregas por día (HU-20)
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca
- **Dirigido por:** José Avila
- **Prompt / objetivo:** atender el pedido del frontend (PR #37): GET /clientes para elegir cliente por nombre y entregas por día (a tiempo vs tarde) para la gráfica del panel.
- **Qué hizo el agente:** `GET /api/v1/clientes` (supervisor; clientes activos `{id, nombre, email}`) y `GET /api/v1/dashboards/entregas-por-dia?dias=N` (por defecto 14, máx. 90, zona America/Panama, ceros en días sin entregas, sin contar entregas sin ETA). Esquemas zod `clienteSchema`, `entregasPorDiaQuerySchema` y `entregaDiaSchema` en `packages/shared`; openapi.yaml, api.md y acceptance-criteria.md (AC-72, AC-73, HU-20).
- **Verificación:** `npm run lint` y pruebas contra PostGIS real: 4 pruebas nuevas (AC-72, AC-73, 400, 403) y pruebas de esquemas en shared.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-clientes-entregas-dia.md)
- **PR:** ver PR de `feature/38-clientes-entregas-dia`

## 2026-12-08 · #8 · API de dashboards (HU-10)
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca
- **Dirigido por:** José Avila
- **Prompt / objetivo:** indicadores agregados para el supervisor: resumen y demoras por punto de control.
- **Qué hizo el agente:** `dashboards/{service,routes}.js`: `GET /dashboards/resumen` (envíos activos, % de entregas a tiempo, alertas abiertas) y `GET /dashboards/demoras` (demora promedio por punto, mayor a menor, misma definición que BR-06). Solo supervisor. openapi.yaml: `entregas_a_tiempo_pct` admite null; `demoras` añade `codigo` y `llegadas`.
- **Verificación:** `npm run lint` y `npm test` en verde contra PostGIS real (114 pruebas de API); datos de prueba con cifras calculadas a mano (66,7 % a tiempo; demoras 90 y 10 min).
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-api-dashboards.md)
- **PR:** ver PR de `feature/8-dashboards`

## 2026-12-08 · #7 · API de alertas y persistencia desde el motor de reglas (HU-19)
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca
- **Dirigido por:** José Avila
- **Prompt / objetivo:** listar y gestionar alertas (reconocer/resolver) y emitir alerta.actualizada; verificar la persistencia desde el motor.
- **Qué hizo el agente:** `alertas/{service,routes}.js`: `GET /alertas` (filtros estado, tipo, envío; paginado; solo supervisor) y `PATCH /alertas/{id}` (avanza abierta → reconocida → resuelta, `resuelta_en`, emite `alerta.actualizada` en el bus). Las alertas llevan `envio_codigo` (también en los mensajes de Socket.IO). openapi.yaml actualizado.
- **Verificación:** `npm run lint` y `npm test` en verde contra PostGIS real: 109 pruebas de API en total; AC-47, AC-48, AC-03, AC-53 (alertas).
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-api-alertas.md)
- **PR:** ver PR de `feature/7-api-alertas`

## 2026-12-08 · #6 · Tiempo real con Socket.IO (HU-06)
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca
- **Dirigido por:** José Avila
- **Prompt / objetivo:** emitir evento.registrado y demás eventos en tiempo real con aislamiento por cliente, y medir RNF-01 (evento → emisión < 1 min) como prueba automatizada.
- **Qué hizo el agente:** `tiempo-real.js` (autenticación por token, salas `envio:{codigo}` y `supervision`, `suscribir`/`desuscribir` con ack, reenvío de los eventos del bus con `emitido_en`); `server.js` conecta API, bus y Socket.IO; helper `arrancarConSocket`; documentación del protocolo y de la reconexión en api.md.
- **Verificación:** `npm run lint` verde y 9 pruebas de Socket.IO contra PostGIS real. NFT-01 (AC-19): 20 repeticiones, máximos: emitido_en − recibido_en = 288 ms, recepción − 201 = −1 ms (el socket llega antes que la respuesta HTTP), extremo a extremo = 296 ms (criterio < 60 s; objetivo interno < 2 s). NFT-04 (AC-63): 3/3 eventos recuperados tras el corte, 0 duplicados.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-socketio.md)
- **PR:** ver PR de `feature/6-socketio`

## 2026-12-08 · #5 · API de rastreo e historial (HU-05)
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca
- **Dirigido por:** José Avila
- **Prompt / objetivo:** consultar el historial cronológico y el GeoJSON de rastreo de un envío, con aislamiento por cliente.
- **Qué hizo el agente:** `rastreo/{service,routes}.js`: `GET /envios/{codigo}/historial` (con `desde` para reconexión) y `GET /envios/{codigo}/rastreo` (FeatureCollection con ruta, puntos de control con `visitado`, eventos y `posicion_actual`). openapi.yaml documenta `desde`.
- **Verificación:** `npm run lint` y pruebas contra PostGIS real: 5 pruebas de rastreo (AC-17, AC-18, aislamiento por cliente, rol operador 403, `desde`).
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-rastreo-historial.md)
- **PR:** ver PR de `feature/5-rastreo`

## 2026-12-08 · #3 · Registro de eventos de punto de control (HU-03)
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca
- **Dirigido por:** José Avila
- **Prompt / objetivo:** POST /envios/{codigo}/eventos con motor de reglas, persistencia transaccional de eventos y alertas, idempotencia y publicación en un bus interno.
- **Qué hizo el agente:** `eventos/{service,routes,mapeo}.js` y `alertas/repositorio.js`: única vía de escritura en `eventos` (bloqueo de la fila del envío, evaluación, INSERT/UPDATE de estado, alertas de rechazo con `evento_id` nulo y avisos ligados al evento; emisión en `bus` solo tras el COMMIT). Contexto del motor en una consulta (menos viajes a la BD). `GET /envios` paginado (hallazgo del script de carga). Script de carga `apps/api/scripts/carga.js` (autocannon) y job `carga-ligera` en CI.
- **Verificación:** `npm run lint` y `npm test` en verde contra PostGIS real (90 pruebas de API). AC-07, 08, 09 (incluidos 8 reenvíos simultáneos), 10..16 vía HTTP, 47, 54, 55, 59, 61 (estático + prueba de propiedades con 200 eventos: 48 aceptados, 152 rechazados, 0 violaciones). AC-62: en local la máquina estaba al 100 % de CPU (baseline /health: 156 rps) y las latencias no eran representativas; se midió en CI (job `carga-ligera`, Linux): 39 761 solicitudes, 1 325 rps, p97,5 = 31 ms, 0 × 5xx, 0 duplicados, 0 perdidos (reporte en `docs/evidencias/pruebas/2026-12-08-nft03-carga-ligera-ci.json`, extraído del log del job).
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-registro-eventos.md)
- **PR:** ver PR de `feature/3-registro-eventos`

## 2026-12-08 · #4 · Motor de reglas de validación BR-01…BR-16 (HU-04)
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca
- **Dirigido por:** José Avila
- **Prompt / objetivo:** implementar el motor de reglas con cobertura positiva y negativa de cada BR-xx y distancias con PostGIS.
- **Qué hizo el agente:** `apps/api/src/reglas/`: `reglas.js` (reglas puras BR-01..06, 08..12, 14, 15), `umbrales.js` (umbrales configurables), `contexto.js` (carga del contexto; distancias con `ST_DistanceSphere` y `geography`), `motor.js` (`evaluar` puro y `evaluarEvento` con PostGIS; orden de reglas, BR-13 idempotencia, BR-16 regla en cada hallazgo). Sin endpoint todavía (lo conecta #3).
- **Verificación:** `npm run lint` y `npm test` en verde: 38 pruebas unitarias del motor (positivas, negativas y de borde por BR) y 10 pruebas contra PostGIS real con el seed. La prueba de propiedades de 200 eventos (AC-61/NFT-09) queda en #3, donde existe la persistencia. Tras integrar develop, el orden de evaluación sigue `PRECEDENCIA_REGLAS` de `packages/shared` y BR-15 devuelve 403/404.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-motor-reglas.md)
- **PR:** ver PR de `feature/4-motor-reglas`

## 2026-12-08 · #2 · API de envíos y rutas (HU-02)
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca
- **Dirigido por:** José Avila
- **Prompt / objetivo:** crear y consultar envíos con código QR único, filtros y aislamiento por cliente; validar BR-07 al crear rutas.
- **Qué hizo el agente:** `GET/POST /envios`, `GET /envios/{codigo}`, `GET/POST /rutas`, `GET /puntos-control`; esquemas zod `envioNuevoSchema` y `rutaNuevaSchema` en `packages/shared`; openapi.yaml y api.md actualizados (los endpoints de rutas no estaban especificados). Corrección del seed: la ruta nacional 3 tenía tramos de 179 km y 163 km (violaban BR-07); se añadieron los puntos Penonomé y Tolé.
- **Verificación:** `npm run lint` y `npm test` en verde contra PostGIS real (24 pruebas de API + shared); AC-04, 05, 06, 53, 56 con pruebas, incluida creación concurrente de códigos y una prueba que valida que el seed cumple BR-07.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-envios-rutas.md)
- **PR:** ver PR de `feature/2-envios`

## 2026-12-08 · #1 · Autenticación JWT con roles (HU-01)
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca
- **Dirigido por:** José Avila
- **Prompt / objetivo:** Push con Firebase Cloud Messaging (issue #14).
- **Qué hizo el agente:** Canal push (firebase-admin, credenciales solo por FCM_SERVICE_ACCOUNT_JSON; plan Spark, sin Cloud Functions) sobre el notificador de #13: envía a dispositivos del cliente y supervisores, elimina tokens inválidos, reintenta con retroceso si FCM cae y registra notificada_push_en. Handler y función para registrar tokens en suscripciones_push. .env.example documenta las variables.
- **Verificación:** npm run lint y npm test en verde (16 pruebas, 9 nuevas con FCM simulado). No se probó contra FCM real por falta de credenciales; el handler POST /auth/push-suscripciones no está montado porque el middleware JWT vive en la rama de auth (#1).
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** log de la sesión no conservado en `evidencias/logs/`
- **PR:** ver PR de la issue #14

## 2026-12-08 · #13 · Correo de alertas con Nodemailer

- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-auth-jwt.md)
- **PR:** ver PR de `feature/1-auth-jwt`

## 2026-12-08 · #16 · Servidor MCP de TraceCore
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca. Relevo de OpenCode, que se detuvo por límite de uso.
- **Dirigido por:** José Avila
- **Prompt / objetivo:** Correo de alertas con Nodemailer (issue #13).
- **Qué hizo el agente:** Módulo apps/api/src/alertas: notificador genérico por canales con reintentos y retroceso exponencial, canal de correo Nodemailer (SMTP por variables de entorno, Mailpit en local) y worker que sondea alertas pendientes; registra notificada_correo_en e intentos_notificacion.
- **Verificación:** npm run lint y npm test en verde (7 pruebas unitarias nuevas). La prueba AC-34 contra Mailpit real se ejecutó manualmente con un contenedor Mailpit y pasó; en CI se omite sin MAILPIT_API. La medición < 5 min contra PostGIS no se automatizó todavía.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** log de la sesión no conservado en `evidencias/logs/`
- **PR:** ver PR de la issue #13

## 2026-12-08 · #1 · Autenticación JWT con roles (HU-01)
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca
- **Dirigido por:** José Avila
- **Prompt / objetivo:** implementar login JWT, middleware de autenticación y roles, límite de intentos y registro de token FCM; verificar migración y seed contra PostGIS real.
- **Qué hizo el agente:** `apps/api/src/{config,db,errors}.js`, `auth/{jwt,middleware,limitador,routes}.js`; `createApp({db, config})` con prefijo `/api/v1`; helper de pruebas que crea una BD PostGIS aislada por archivo (`apps/api/testing/db.js`); servicio PostGIS en CI.
- **Verificación:** `npm run lint` y `npm test` en verde con PostGIS real (postgis/postgis:16-3.4): migración 001 y seed aplicados sin errores; AC-01, 02, 03, 49, 50, 51, 52 con pruebas automatizadas. AC-53 (403 por rol en rutas de supervisor) se completa en las issues que crean esas rutas (#2, #7, #8) con la misma matriz.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-auth-jwt.md)
- **PR:** ver PR de `feature/1-auth-jwt`


## 2026-12-08 · #16 · Servidor MCP de TraceCore
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca. Relevo de OpenCode, que se detuvo por límite de uso.
- **Dirigido por:** José Avila
- **Prompt / objetivo:** Servidor MCP de TraceCore (issue #16).
- **Qué hizo el agente:** Servidor MCP (SDK oficial, stdio) con consultar_envio, listar_alertas y generar_informe sobre la API REST, aprovechando api.js y config.js que dejó OpenCode sin commit; errores con token enmascarado; README con la conexión a Claude Desktop.
- **Verificación:** npm run lint y npm test en verde (10 pruebas en apps/mcp con un cliente MCP en memoria y una API simulada según openapi.yaml). Se verificó el arranque real por stdio con un cliente del SDK. No se probó contra la API real (aún no integrada) ni dentro de Claude Desktop.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** log de la sesión no conservado en `evidencias/logs/`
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

## 2026-12-16 · #58 · Ruta por calles reales en el mapa del portal
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca
- **Dirigido por:** José Avila
- **Prompt / objetivo:** que la polilínea del recorrido siga las calles (Leaflet Routing Machine + OSRM público) con respaldo a línea recta si falla o pasa de ~4 s.
- **Qué hizo el agente:** `services/rutaCalles.js` (router `L.Routing.osrmv1`, timeout 4 s, solo puntos consecutivos reales, `null` con menos de 2 puntos); `MapaEnvio` dibuja la recta de inmediato y la reemplaza por la ruta de OSRM si llega; pruebas unitarias.
- **Verificación:** lint, `npm test` y `vite build` en verde; verificado en navegador (Vite dev en modo demo, envío TC-0003) con OSRM real. No se probó contra docker compose ni la API real (no disponibles en la sesión); la demo usa el mismo componente.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log](evidencias/logs/2026-12-16-claude-ruta-calles.md) · [antes](evidencias/capturas/2026-12-16-ruta-calles-antes.png) · [después](evidencias/capturas/2026-12-16-ruta-calles-despues.png)
- **PR:** #58

## 2026-12-16 · Portada de la presentación (agente Pillow)
- **Prompt / objetivo:** José pidió en el chat agregar una lámina de portada (título, qué resuelve, su nombre); él decidió que fueran 6 láminas en total, pasándose del máximo de 5 que pide la guía.
- **Qué hizo el agente:** creó una lámina nueva con python-pptx (título "TraceCore", el lema, el problema que resuelve, y "José Avila · Proyecto final · Tópicos Especiales II · UTP 1GS-241"), reutilizando los colores y fuentes de las demás láminas, la insertó como lámina 1 y renumeró el pie "n/6" de todas. Re-exportó las 6 vistas previas con PowerPoint.
- **Revisión humana:** José pidió el contenido y el número de láminas; revisó la lámina 1 sobre la vista previa.
- **Evidencias:** `docs/presentacion/preview/lamina-1.png` a `lamina-6.png`.

## 2026-12-16 · Merge de #59 sin CI en verde (agente Pillow)
- **Qué pasó:** los 3 checks del PR #59 (commit 9fc0e89) fallaron en "Initialize containers" por un límite de Docker Hub (429 Too Many Requests al bajar postgis/postgis:16-3.4), no por el código; el commit anterior del mismo PR (8b869e2) había pasado el mismo CI en verde.
- **Qué hizo el agente:** le pidió a QA que confirmara el diff del último ajuste (caché acotada a 20 entradas) leyendo el código y los resultados locales del worker, sin depender del CI.
- **Decisión humana:** José autorizó mergear con esa aprobación, por el plazo de la entrega de hoy. El merge queda documentado como excepción; conviene reintentar el CI en develop más tarde para confirmarlo en verde.
