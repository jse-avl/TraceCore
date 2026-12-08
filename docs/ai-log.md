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

## 2026-12-08 · #14 · Push con Firebase Cloud Messaging
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca. Relevo de OpenCode, que se detuvo por límite de uso.
- **Dirigido por:** José Avila
- **Prompt / objetivo:** Push con Firebase Cloud Messaging (issue #14).
- **Qué hizo el agente:** Canal push (firebase-admin, credenciales solo por FCM_SERVICE_ACCOUNT_JSON; plan Spark, sin Cloud Functions) sobre el notificador de #13: envía a dispositivos del cliente y supervisores, elimina tokens inválidos, reintenta con retroceso si FCM cae y registra notificada_push_en. Handler y función para registrar tokens en suscripciones_push. .env.example documenta las variables.
- **Verificación:** npm run lint y npm test en verde (16 pruebas, 9 nuevas con FCM simulado). No se probó contra FCM real por falta de credenciales; el handler POST /auth/push-suscripciones no está montado porque el middleware JWT vive en la rama de auth (#1).
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-push-fcm.md)
- **PR:** ver PR de la issue #14

## 2026-12-08 · #13 · Correo de alertas con Nodemailer
- **Agente / modelo:** claude (Claude Sonnet 5.5), despachado por el coordinador de Orca. Relevo de OpenCode, que se detuvo por límite de uso.
- **Dirigido por:** José Avila
- **Prompt / objetivo:** Correo de alertas con Nodemailer (issue #13).
- **Qué hizo el agente:** Módulo apps/api/src/alertas: notificador genérico por canales con reintentos y retroceso exponencial, canal de correo Nodemailer (SMTP por variables de entorno, Mailpit en local) y worker que sondea alertas pendientes; registra notificada_correo_en e intentos_notificacion.
- **Verificación:** npm run lint y npm test en verde (7 pruebas unitarias nuevas). La prueba AC-34 contra Mailpit real se ejecutó manualmente con un contenedor Mailpit y pasó; en CI se omite sin MAILPIT_API. La medición < 5 min contra PostGIS no se automatizó todavía.
- **Decisiones y correcciones humanas:** ninguna todavía.
- **Evidencias:** [log de la sesión](evidencias/logs/2026-12-08-claude-correo-alertas.md)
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
