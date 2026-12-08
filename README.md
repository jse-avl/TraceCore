# TraceCore

Trazabilidad de mercancías en tiempo real: transparencia, seguridad y control desde el origen hasta la entrega. Proyecto final de **Tópicos Especiales II** (UTP, 1GS-241), entrega **16 dic 2026**, desarrollado con **multiagentes de IA** (Claude, Antigravity, OpenCode) dirigidos por José Avila.

## Documentación

Todo en [`docs/specs/`](docs/specs): [outcome](docs/specs/outcome.md) · [arquitectura](docs/specs/architecture.md) · [reglas de negocio](docs/specs/business-rules.md) · [API](docs/specs/api.md) / [OpenAPI](docs/specs/openapi.yaml) · [modelo de datos](docs/specs/data-model.md) · [criterios de aceptación](docs/specs/acceptance-criteria.md) · [plan de pruebas](docs/specs/test-plan.md) · [UX/UI](docs/specs/ux-ui.md).
Uso de IA: [`docs/ai-log.md`](docs/ai-log.md) · evidencias: [`docs/evidencias/`](docs/evidencias/README.md) · convenciones para agentes: [`AGENTS.md`](AGENTS.md).

## Estructura

```
apps/api        API Node.js + Express (REST, Socket.IO, JWT)  + db/ (migraciones y seed)
apps/web        PWA React + Vite (operador, cliente, supervisor)
apps/mcp        Servidor MCP de TraceCore
packages/shared Esquemas zod de eventos y estados
skills/         Skills para agentes (commits, ai-log, pr)
```

## Puesta en marcha

Requisitos: Node ≥ 20, Docker.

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

Copia `.env.example` a `.env` para ejecutar sin Docker. Usuarios de demo (contraseña `tracecore123`): `supervisor@`, `operador@`, `cliente@tracecore.test`.

## Flujo de trabajo

Ramas `feature/<issue>-<slug>` → PR a `develop` con `Closes #n`. Backlog en las issues del milestone «Entrega 16 dic». Ver [`AGENTS.md`](AGENTS.md).

## Licencia

Ver [LICENSE](LICENSE).
