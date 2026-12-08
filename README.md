# TraceCore

Trazabilidad de mercancÃ­as en tiempo real: transparencia, seguridad y control desde el origen hasta la entrega. Proyecto final de **TÃ³picos Especiales II** (UTP, 1GS-241), entrega **16 dic 2026**, desarrollado con **multiagentes de IA** (Claude, Antigravity, OpenCode) dirigidos por JosÃ© Avila.

## DocumentaciÃ³n

Todo en [`docs/specs/`](docs/specs): [outcome](docs/specs/outcome.md) Â· [arquitectura](docs/specs/architecture.md) Â· [reglas de negocio](docs/specs/business-rules.md) Â· [API](docs/specs/api.md) / [OpenAPI](docs/specs/openapi.yaml) Â· [modelo de datos](docs/specs/data-model.md) Â· [criterios de aceptaciÃ³n](docs/specs/acceptance-criteria.md) Â· [plan de pruebas](docs/specs/test-plan.md) Â· [UX/UI](docs/specs/ux-ui.md).
Uso de IA: [`docs/ai-log.md`](docs/ai-log.md) Â· evidencias: [`docs/evidencias/`](docs/evidencias/README.md) Â· convenciones para agentes: [`AGENTS.md`](AGENTS.md).

## Estructura

```
apps/api        API Node.js + Express (REST, Socket.IO, JWT)  + db/ (migraciones y seed)
apps/web        PWA React + Vite (operador, cliente, supervisor)
apps/mcp        Servidor MCP de TraceCore
packages/shared Esquemas zod de eventos y estados
skills/         Skills para agentes (commits, ai-log, pr)
```

## Puesta en marcha

Requisitos: Node â‰¥ 20, Docker.

```bash
npm install
npm run lint && npm test
docker compose up --build      # db (PostGIS), mailpit, api, web
```

| Servicio | URL |
|---|---|
| Web | http://localhost:5173 |
| API | http://localhost:3000/health |
| Mailpit (correo) | http://localhost:8025 |

## Despliegue

- **Local con Docker (recomendado):** `docker compose up --build`. Levanta `db` (PostGIS 16-3.4 con migración `001_init.sql` y seed `001_demo.sql`), `mailpit` (SMTP `:1025`, UI `:8025`), `api` (`:3000`) y `web` (`:5173`). La API espera a que la base esté sana.
- **Local sin Docker:** copiar `.env.example` a `.env`, levantar PostgreSQL+PostGIS y Mailpit, aplicar `apps/api/db/migrations/001_init.sql` y `apps/api/db/seeds/001_demo.sql`, luego `npm run dev:api` y `npm run dev:web`.
- **CI:** `.github/workflows/ci.yml` levanta PostGIS como servicio, aplica migración/seed y ejecuta `npm run lint` + `npm test` (incluye AC-65).
- **Variables:** ver `.env.example`. Credenciales FCM/SMTP solo por entorno; no commitear secretos.

Usuarios de demo (contraseña `tracecore123`): `supervisor@tracecore.test`, `operador@tracecore.test`, `cliente@tracecore.test`.

## Flujo de trabajo

Ramas `feature/<issue>-<slug>` â†’ PR a `develop` con `Closes #n`. Backlog en las issues del milestone Â«Entrega 16 dicÂ». Ver [`AGENTS.md`](AGENTS.md).

## Licencia

Ver [LICENSE](LICENSE).

