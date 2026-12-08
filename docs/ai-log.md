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

## 2026-12-08 · #12 · Sistema de diseño y navegación por rol (UX)
- **Agente / modelo:** antigravity (Gemini 4 Hydrogen), despachado por el coordinador de Orca
- **Dirigido por:** José Avila
- **Prompt / objetivo:** implementar el sistema de diseño, primitivos UI, autenticación JWT con respaldo demo y rutas protegidas por rol (`AC-33`, `RNF-08`, `ux-ui.md`) en `apps/web`.
- **Qué hizo el agente:** creó tokens CSS (`tokens.css`, `global.css`), componentes UI accesibles (≥ 44 px, contraste AA), `AuthContext` con decodificación JWT y respaldo demo (`001_demo.sql`), `AppShell` responsivo (360 px móvil / escritorio) y `RutaProtegida` por rol; agregó pruebas unitarias de `AC-33`.
- **Verificación:** `npm run lint`, `npm test` (7 pruebas web en verde) y `npm run build -w apps/web` en verde; verificado en navegador a 360×800 y 1280×800 sin desbordamiento horizontal ni errores de consola.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-antigravity-ux-sistema-diseno.md), [captura login 360 px](evidencias/capturas/2026-12-08-12-login-360.png), [captura operador 360 px](evidencias/capturas/2026-12-08-12-operador-360.png), [captura supervisor escritorio](evidencias/capturas/2026-12-08-12-supervisor-escritorio.png)
- **PR:** #26 (rama `feature/12-ux-sistema-diseno`)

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
- **PR:** ver PR de `feature/0-fundacion`
