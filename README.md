# TraceCore

Trazabilidad de mercancías en tiempo real: transparencia, seguridad y control desde el origen hasta la entrega. Proyecto final de **Tópicos Especiales II** (UTP, 1GS-241), entrega 16 dic 2026, desarrollado con **multiagentes de IA** dirigidos por José Avila. Versión **1.0.0** ([CHANGELOG](CHANGELOG.md)).

## Qué es, problema y outcome

**Problema:** el cliente no sabe dónde está su mercancía ni si llegará a tiempo; la información de origen, transporte, aduana y entrega está dispersa y llega tarde; los retrasos y desvíos se detectan cuando el daño ya está hecho; la empresa no ve en qué punto de la cadena fallan los envíos.

**Outcome:**

| Usuario | Resultado |
|---|---|
| Cliente | Ve en un mapa y una línea de tiempo dónde está su paquete y recibe un aviso si algo cambia. |
| Operador | Registra el estado con un escaneo QR + GPS y sabe de inmediato si el dato es incoherente. |
| Supervisor | Detecta retrasos y desvíos a tiempo, consulta dashboards y genera informes PDF/Excel. |
| Asistente de IA | Consulta un envío, lista alertas y genera informes mediante el servidor MCP. |

Metas medidas: evento visible al cliente en < 1 min (RNF-01), alertas en < 5 min (RNF-02), 100 % de eventos validados (RNF-03). Detalle en [`docs/specs/outcome.md`](docs/specs/outcome.md).

## Capturas

Capturas automáticas con la API real ([`docs/evidencias/capturas/`](docs/evidencias/capturas)):

| Operador: escanear | Cliente: detalle del envío | Supervisor: dashboard |
|---|---|---|
| ![operador](docs/evidencias/capturas/2026-12-08-operador-ux-o2-escanear-celular.png) | ![cliente](docs/evidencias/capturas/2026-12-08-cliente-ux-c3-detalle-de-envio-celular.png) | ![supervisor](docs/evidencias/capturas/2026-12-08-supervisor-ux-s1-dashboard-escritorio.png) |

Más: [alertas](docs/evidencias/capturas/2026-12-08-supervisor-ux-s3-alertas-escritorio.png) · [informes](docs/evidencias/capturas/2026-12-08-supervisor-ux-s5-informes-escritorio.png) · [cola sin conexión](docs/evidencias/capturas/2026-12-08-operador-ux-o5-cola-sin-conexion-celular.png).

## Arquitectura

**Final** (detalle en [`docs/specs/architecture.md`](docs/specs/architecture.md); editable: [`.drawio`](docs/architecture/arquitectura-final.drawio)):

![Arquitectura final](docs/architecture/arquitectura-final.png)

**Original:**

![Arquitectura original](docs/architecture/arquitectura-original.png)

Cambios y motivos: [`docs/architecture/cambios.md`](docs/architecture/cambios.md) (Nodemailer + Mailpit en lugar de SendGrid, FCM con `firebase-admin`, servidor MCP, Socket.IO, Docker Compose y CI con e2e).

## Stack

| Capa | Tecnología |
|---|---|
| Web (PWA) | React, Vite, vite-plugin-pwa, Leaflet + OpenStreetMap, Chart.js, jsQR |
| API | Node.js 22, Express, Socket.IO, JWT, zod |
| Datos | PostgreSQL 16 + PostGIS 3.4 |
| Alertas | Nodemailer (SMTP, Mailpit en local), Firebase Cloud Messaging (`firebase-admin`) |
| Informes | PDFKit, ExcelJS |
| IA | Servidor MCP (`@modelcontextprotocol/sdk`, stdio) |
| Calidad | `node:test`, Vitest, Playwright, autocannon, ESLint, GitHub Actions |
| Operación | npm workspaces, Docker Compose, despliegue en Render (`render.yaml`) |

## Cómo levantarlo

Requisitos: Node ≥ 20 y Docker.

```bash
cp .env.example .env        # solo para correr sin Docker; con Docker no hace falta
docker compose up --build   # db (PostGIS), mailpit, api, web
```

| Servicio | URL |
|---|---|
| Web | http://localhost:5173 |
| API (salud) | http://localhost:3000/health |
| Mailpit (correo) | http://localhost:8025 |

**Si un puerto está ocupado** (p. ej. 5432 por otro PostgreSQL), cámbialo sin tocar el archivo: `DB_PORT=5433 docker compose up --build`. Variables de puertos del host: `DB_PORT` (5432), `API_PORT` (3000), `WEB_PORT` (5173), `SMTP_PORT` (1025) y `MAILPIT_PORT` (8025); se pueden combinar, p. ej. `DB_PORT=5433 API_PORT=3001 docker compose up --build`.

Compose aplica la migración `001_init.sql` y el seed de demo (`SEED_DEMO=true`). Variables documentadas en [`.env.example`](.env.example): `DATABASE_URL`, `JWT_SECRET` (obligatorio y distinto del ejemplo en producción), `SMTP_*`, `FCM_SERVICE_ACCOUNT_JSON` o `FCM_SERVICE_ACCOUNT_BASE64` (el JSON de Firebase en una línea o en base64; vacío = push desactivado), `CORS_ORIGINS`, `TRACECORE_API_*`. Sin Docker: levantar PostgreSQL+PostGIS y Mailpit, `npm run db:migrate && npm run db:seed`, luego `npm run dev:api` y `npm run dev:web`.

**Usuarios del seed** (contraseña `tracecore123`):

| Rol | Correo |
|---|---|
| supervisor | `supervisor@tracecore.test` |
| operador | `operador@tracecore.test` |
| cliente | `cliente@tracecore.test` |

## Despliegue público (Render)

Para la demo hay un despliegue gratuito descrito en el Blueprint [`render.yaml`](render.yaml) (API, web estática y PostgreSQL con PostGIS) y en la guía [`docs/deploy.md`](docs/deploy.md): crear el Blueprint en Render, completar las variables opcionales (SMTP con Brevo o Gmail, push con `FCM_SERVICE_ACCOUNT_BASE64`) y verificar con `npm run smoke -- <url>`. La base gratuita de Render caduca a los 30 días; la guía incluye el plan B con Neon.

## Cómo correr las pruebas

```bash
npm install
npm run lint
# Las pruebas de la API usan PostGIS: TEST_DATABASE_URL apunta a un servidor (crea y borra bases aisladas)
export TEST_DATABASE_URL=postgres://tracecore:tracecore@localhost:5432/postgres
npm test                      # unitarias e integración (API, web, MCP, shared, utilidades e2e)
npm run test:coverage         # con cobertura (API ≈ 96 % líneas)
npm run e2e                   # Playwright: login por rol, QR, GPS, tiempo real, BR-08, informes, correo en Mailpit
npm run capturas              # regenera las capturas por rol
npm run carga -w apps/api     # carga ligera (20 conexiones × 30 s, autocannon)
```

Estado al 2026-12-08: 277 pruebas unitarias/de integración en verde (API 171 con 5 omitidas, web 75 con 1 omitida, utilidades e2e 13, MCP 10, shared 8) y 15 e2e Playwright. Reportes en [`docs/evidencias/pruebas/`](docs/evidencias/pruebas). Plan: [`docs/specs/test-plan.md`](docs/specs/test-plan.md).

## Servidor MCP

Permite a un asistente de IA (Claude Desktop, etc.) usar TraceCore. Herramientas: `consultar_envio`, `listar_alertas`, `generar_informe`. Habla con la API REST con un JWT de servicio (rol `supervisor`); no accede a la BD ni imprime el token.

1. `docker compose up` y obtener el token: `POST /api/v1/auth/login` como supervisor.
2. En `claude_desktop_config.json`:

```json
{ "mcpServers": { "tracecore": {
  "command": "node", "args": ["C:/ruta/a/TraceCore/apps/mcp/src/server.js"],
  "env": { "TRACECORE_API_URL": "http://localhost:3000/api/v1", "TRACECORE_API_TOKEN": "<jwt-de-supervisor>" } } } }
```

3. Reiniciar el asistente y preguntar: «¿Cuál es el estado del envío TC-0001?». Guía completa: [`apps/mcp/README.md`](apps/mcp/README.md).

## Estructura del repositorio

```
apps/api         API Express + Socket.IO; db/ (migraciones, seed, runner); test/
apps/web         PWA React: operador, cliente y supervisor
apps/mcp         Servidor MCP
packages/shared  Esquemas zod de eventos y estados
e2e/             Pruebas Playwright y capturas automáticas
docs/deploy.md    Despliegue público en Render (con render.yaml en la raíz)
docs/specs       Especificaciones (índice en docs/specs/README.md)
docs/architecture Diagramas original y final, cambios.md
docs/evidencias  capturas/, logs/ de agentes, pruebas/
docs/ai-log.md   Bitácora de IA · docs/entrega.md checklist de la guía
skills/          Skills para agentes (commits, ai-log, pr)
```

## Documentación

[Specs](docs/specs/README.md) · [outcome](docs/specs/outcome.md) · [arquitectura](docs/specs/architecture.md) · [reglas de negocio](docs/specs/business-rules.md) · [API](docs/specs/api.md) / [OpenAPI](docs/specs/openapi.yaml) · [modelo de datos](docs/specs/data-model.md) · [criterios de aceptación](docs/specs/acceptance-criteria.md) · [plan de pruebas](docs/specs/test-plan.md) · [calidad](docs/specs/quality.md) · [UX/UI](docs/specs/ux-ui.md) · [AI log](docs/ai-log.md) · [evidencias](docs/evidencias/README.md) · [checklist de entrega](docs/entrega.md) · [CHANGELOG](CHANGELOG.md) · [AGENTS.md](AGENTS.md).

## Desarrollo con multiagentes

| Rol | Quién | Responsabilidad |
|---|---|---|
| Director | José Avila | Define el producto, prioriza, revisa y aprueba; es quien hace los merges con el orquestador. |
| Orquestador | **Pillow** (Claude Opus 5.5) | Despacha las issues a los workers, vigila CI y revisiones, y fusiona los PR aprobados. |
| Worker | **Claude** | API, auth, eventos, reglas, rastreo, Socket.IO, alertas, MCP, informes, e2e y relevos. |
| Worker | **Antigravity** | PWA del operador, sistema de diseño y UX. |
| Worker | **OpenCode** | Docker/CI/deploy y arranque de alertas, informes y MCP. |
| Bot | **QA** | Revisa cada PR: criterios de aceptación, contrato, pruebas y alcance. |
| Bot | **Calidad** | Revisa cada PR contra ISO 29148/25010/29119: trazabilidad, seguridad, fiabilidad. |

Flujo: issue (label `agente:*`) → rama `feature/<issue>-<slug>` → PR a `develop` con `Closes #n` → revisión de QA y Calidad → correcciones → merge por el orquestador.

**Identificación:** cada commit lleva `[agent:claude|antigravity|opencode|pillow]` o `[human]` en el asunto y un cuerpo que termina en `Por: Agente <nombre> (<modelo>) · Dirigido por: José Avila` + `Co-Authored-By` ([`skills/commits`](skills/commits/SKILL.md)). Cada PR lleva el mismo sufijo en el título, `Closes #n`, los AC cubiertos y el label del agente ([`skills/pr`](skills/pr/SKILL.md)). Los merges de Pillow se marcan `[agent:pillow]`. Métricas e incidentes: [`docs/ai-log.md`](docs/ai-log.md).

## Licencia

Ver [LICENSE](LICENSE).
