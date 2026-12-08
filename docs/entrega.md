# Checklist de entrega (guía DSaIA-ProyectoFinal-1GS241, sección «Entregar»)

Entrega: 16 dic 2026, 5:30 PM (MS Teams). Repositorio: https://github.com/jse-avl/TraceCore

| # | Elemento de la guía | Cumplido | Dónde está |
|---|---|---|---|
| 1 | Repositorio Git (con uso de branch) | ✅ | https://github.com/jse-avl/TraceCore · ramas [`main`](https://github.com/jse-avl/TraceCore/tree/main) ← [`develop`](https://github.com/jse-avl/TraceCore/tree/develop) ← [`feature/*`](https://github.com/jse-avl/TraceCore/branches) (flujo en [AGENTS.md](../AGENTS.md#flujo-de-ramas)) |
| 2 | Issues | ✅ | https://github.com/jse-avl/TraceCore/issues?q=is%3Aissue (24 cerradas, #1–#19, #38, #43, #45, #47, #51; labels `agente:*` y `modulo:*`) |
| 3 | Commits identificables (humano, agente) | ✅ | Marca `[agent:claude\|antigravity\|opencode\|pillow]` o `[human]` y pie `Por: … · Dirigido por: José Avila`: [skills/commits](../skills/commits/SKILL.md), [historial](https://github.com/jse-avl/TraceCore/commits/develop); métricas en [ai-log](ai-log.md#resumen-y-métricas) |
| 4 | PRs / equivalente (humano y/o agente) | ✅ | https://github.com/jse-avl/TraceCore/pulls?q=is%3Apr+is%3Amerged (26 fusionados, con `Closes #n`, AC cubiertos y revisiones de QA y Calidad); plantilla: [skills/pr](../skills/pr/SKILL.md) |
| 5 | Pruebas automatizadas | ✅ | e2e: [`e2e/flujo-principal.spec.js`](../e2e/flujo-principal.spec.js), reporte [`docs/evidencias/pruebas/playwright-report`](evidencias/pruebas/playwright-report/index.html); CI: [`.github/workflows/ci.yml`](../.github/workflows/ci.yml); carga: [`apps/api/scripts/carga.js`](../apps/api/scripts/carga.js); plan: [test-plan](specs/test-plan.md) |
| 6 | Pruebas unitarias | ✅ | [`apps/api/test`](../apps/api/test) (171), [`apps/web/src/test`](../apps/web/src/test) (75), [`apps/mcp/test`](../apps/mcp/test) (10), [`packages/shared/test`](../packages/shared/test) (8); matriz en [quality.md](specs/quality.md); cómo correrlas: [README](../README.md#cómo-correr-las-pruebas) |
| 7 | Historial de cambios | ✅ | [CHANGELOG.md](../CHANGELOG.md) (v1.0.0, 2026-12-08) |
| 8 | Modelo de datos | ✅ | [docs/specs/data-model.md](specs/data-model.md) · migración [`001_init.sql`](../apps/api/db/migrations/001_init.sql) · seed [`001_demo.sql`](../apps/api/db/seeds/001_demo.sql) |
| 9 | Diagrama de arquitectura (final) | ✅ | [arquitectura-final.png](architecture/arquitectura-final.png) · [.drawio](architecture/arquitectura-final.drawio) · [original](architecture/arquitectura-original.png) · [cambios](architecture/cambios.md) · [architecture.md](specs/architecture.md) |
| 10 | README | ✅ | [README.md](../README.md) |
| 11 | AI Development Log | ✅ | [docs/ai-log.md](ai-log.md) · logs de sesión en [`docs/evidencias/logs`](evidencias/logs) |
| 12 | Specs: outcome | ✅ | [specs/outcome.md](specs/outcome.md) |
| 13 | Specs: architecture | ✅ | [specs/architecture.md](specs/architecture.md) |
| 14 | Specs: business-rules | ✅ | [specs/business-rules.md](specs/business-rules.md) |
| 15 | Specs: api | ✅ | [specs/api.md](specs/api.md) · [openapi.yaml](specs/openapi.yaml) |
| 16 | Specs: acceptance-criteria | ✅ | [specs/acceptance-criteria.md](specs/acceptance-criteria.md) |
| 17 | Specs: ai-log | ✅ | [docs/ai-log.md](ai-log.md) |
| 18 | Specs adicionales | ✅ | [data-model](specs/data-model.md), [test-plan](specs/test-plan.md), [quality](specs/quality.md), [ux-ui](specs/ux-ui.md); índice: [specs/README.md](specs/README.md) |

## Despliegue y demo

- Local: `docker compose up --build` (si el puerto 5432 está ocupado: `DB_PORT=5433 docker compose up --build`; ver [README](../README.md#cómo-levantarlo)).
- Público gratuito en Render: [`render.yaml`](../render.yaml) y guía [`docs/deploy.md`](deploy.md) (push con `FCM_SERVICE_ACCOUNT_BASE64`).

## Presentación (≤ 4 min, ≤ 5 láminas)

- Arquitectura original + final: [original](architecture/arquitectura-original.png), [final](architecture/arquitectura-final.png).
- Elementos de «Entregar» sugeridos: issues y PRs, commits identificables, pruebas automatizadas y AI log.
- Demo: despliegue en Render ([deploy.md](deploy.md)) o `docker compose up --build` y usuarios del seed en el [README](../README.md#cómo-levantarlo). Capturas: [`docs/evidencias/capturas`](evidencias/capturas).

## Pendiente fuera del repo

Subir el proyecto a la asignación «Proyecto Final» en MS Teams antes del 16 dic, 5:30 PM (lo hace el director).
