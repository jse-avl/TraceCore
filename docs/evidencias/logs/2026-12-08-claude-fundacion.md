# Log: fundación del repositorio

- **Fecha:** 2026-12-08
- **Agente / modelo:** claude (Claude Sonnet 5.5) · Dirigido por: José Avila
- **Rama:** `feature/0-fundacion`

## Especificación recibida (resumen)

Crear el monorepo (npm workspaces: `apps/api`, `apps/web`, `apps/mcp`, `packages/shared`), docker-compose, CI, specs en `docs/specs/`, migración PostGIS y seed de Panamá, `AGENTS.md` y skills, y el backlog de GitHub (labels, milestone «Entrega 16 dic», issues por agente). Más tarde se añadió la carpeta de evidencias.

## Comandos clave

```text
git checkout -b feature/0-fundacion develop
npm install
npm run lint
npm test
gh label create … ; gh api repos/jse-avl/TraceCore/milestones …
gh issue create … (backlog)
gh pr create --base develop
```

## Resultado de las pruebas

- `npm run lint`: sin errores (tras quitar importaciones de React innecesarias con el runtime JSX automático).
- `npm test`: shared 2/2, api 1/1, mcp 1/1, web 1/1.
- Corrección durante la sesión: `node --test test/` falla en Node 24; se usa `node --test`.

## Decisiones

- JavaScript ESM en todo el monorepo; zod en `packages/shared`.
- Seed con `crypt(..., gen_salt('bf'))` de pgcrypto para las contraseñas de demo.
- No se verificó `docker compose up` ni la migración contra un PostgreSQL real en esta tarea (ver issue de infraestructura).

## Rondas posteriores

- Correcciones del bot Calidad: [log](2026-12-08-claude-correcciones-calidad.md).
- Correcciones del bot QA: [log](2026-12-08-claude-correcciones-qa.md).
- Esta sesión sí verificó la migración y el seed contra PostGIS real (en la ronda QA); la afirmación «no se verificó» de arriba quedó superada.
- PR: #20.
