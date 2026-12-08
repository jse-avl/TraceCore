# AGENTS.md — convenciones para agentes de IA

Proyecto: **TraceCore** (trazabilidad de mercancías). Lee antes de trabajar: `docs/specs/outcome.md`, `business-rules.md`, `api.md`/`openapi.yaml`, `data-model.md` y el AC-xx de tu issue en `acceptance-criteria.md`. Todo el contenido (código comentado, docs, commits, PRs) en **español**.

## Agentes y áreas

| Agente | Label | Áreas |
|---|---|---|
| Claude | `agente:claude` | API, auth JWT, registro de eventos, motor de reglas, rastreo/historial, Socket.IO |
| Antigravity | `agente:antigravity` | PWA operador (QR + GPS), portal cliente (Leaflet), panel supervisor (Chart.js), UX |
| OpenCode | `agente:opencode` | Alertas (Nodemailer + FCM), informes PDF/Excel, servidor MCP, Docker/CI/deploy, e2e Playwright |

Trabaja solo en las issues con tu label. Si necesitas tocar otra área, deja un comentario en la issue.

## Repositorio

- Monorepo npm workspaces, JavaScript ESM. `apps/api`, `apps/web`, `apps/mcp`, `packages/shared`.
- Comandos: `npm install`, `npm run lint`, `npm test`. Un PR no se abre con lint o tests en rojo.
- Los contratos viven en `packages/shared` (zod) y `docs/specs/openapi.yaml`; si cambias uno, actualiza el otro y la spec.
- Las reglas de negocio se identifican como `BR-xx`; las pruebas nombran el `AC-xx` que cubren.
- No incluyas secretos; usa `.env.example`.

## Flujo de ramas

- `main` ← `develop` ← `feature/<issue>-<slug>` (por ejemplo `feature/12-motor-reglas`).
- Un PR por issue hacia `develop`, con `Closes #n` en la descripción. No hagas merge tú mismo: lo hace el humano tras revisar.

## Commits (obligatorio)

Conventional Commits con marca de agente:

```
<tipo>(<ámbito>): <descripción> [agent:<claude|antigravity|opencode>]

<cuerpo opcional>

Por: Agente <nombre> (<modelo>) · Dirigido por: José Avila
Co-Authored-By: <Agente> <correo-del-agente>
```

- Tipos: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `ci`, `build`, `perf`.
- Ámbitos: `api`, `web`, `mcp`, `shared`, `db`, `infra`, `docs`, o el módulo (`registro`, `validacion`, `rastreo`, `alertas`, `dashboards`, `informes`).
- Commits humanos: `[human]` en lugar de `[agent:…]` y el cuerpo termina con `Por: José Avila` (sin `Co-Authored-By`).
- El `Co-Authored-By` lo indica el entorno del agente; úsalo tal cual.
- Detalle y ejemplos: `skills/commits/SKILL.md`.

## Bitácora de IA y evidencias

- Cada tarea de agente agrega una entrada en `docs/ai-log.md` (`skills/ai-log/SKILL.md`).
- Todo PR guarda el log de su tarea en `docs/evidencias/logs/<fecha>-<agente>-<tarea>.md` y lo enlaza desde `docs/ai-log.md`.
- Todo PR de UI guarda capturas en `docs/evidencias/capturas/<fecha>-<issue>-<descripcion>.png` y las enlaza en la descripción del PR.
- Reportes de cobertura y Playwright van en `docs/evidencias/pruebas/`. Convención completa: `docs/evidencias/README.md`.

## Pull requests

Sigue `skills/pr/SKILL.md`: título tipo commit, `Closes #n`, AC-xx cubiertos, pruebas ejecutadas, enlaces a evidencias.

## CHANGELOG

Agrega tu cambio bajo `## [Unreleased]` en `CHANGELOG.md` (Keep a Changelog).
