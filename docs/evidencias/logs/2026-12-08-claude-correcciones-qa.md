# Log: correcciones del bot QA al PR #20

- **Fecha:** 2026-12-08 · **Agente:** claude (Claude Sonnet 5.5) · Dirigido por: José Avila · **Rama:** `feature/0-fundacion` (solo commits nuevos; tres workers parten de esta rama)

## Hallazgos y resolución

| # | Hallazgo | Estado | Resolución |
|---|---|---|---|
| B1 | Issues citan AC-49..66 | Vigente (tabla incompleta) | AC-49..66 existen; tabla historias↔issues completada con AC-67 (#4) y AC-44, 65, 68..71 (#17) |
| B2 | AC-11 contradice BR-04 | Vigente | BR-04 y BR-05 con un solo umbral; AC-11 con códigos explícitos |
| B3 | BR-02/03/07/10/14/15 sin escenario propio | Parcial | AC-57, 58, 56, 67 (nuevo), 60, 54/55; AC-12 solo BR-08 |
| B4 | OpenAPI y precedencia | Vigente | 200/400/401/403/404/422 en eventos; precedencia y 400 vs 422 en business-rules; `/health` con servidor propio; `packages/shared` con `PRECEDENCIA_REGLAS`, `errorSchema`, `eventoRespuestaSchema` |
| B5 | CI | Vigente | PostGIS, migración + seed (dos veces), cobertura, `vite build`, artefacto; e2e pendiente en #18 |
| B6 | Log de fundación | Ya existía (commit de la fundación); se amplió y el placeholder de ai-log se reemplazó por #20 | Hecho |
| B7 | AC-44 y runner | Vigente | AC-44, 68..71 con un comando cada uno; `npm run db:migrate` / `db:seed` con tablas de control |
| NB | «Dado», «Assalo», .dockerignore, bcrypt, audit | «Assalo» no existe en la cabeza actual (el texto dice «Úsalo»); resto vigente | Ver commits |

## Decisiones
- BR-07 pasa de 400 a **422** (regla de negocio, no de esquema); punto de control inactivo pasa de 422 a **403** (como pidió QA).
- Seed idempotente mediante tabla `schema_seeds`; en Docker la API migra al arrancar y siembra solo con `SEED_DEMO=true`.
- `zod` 4.6.7 y `vitest` 5.1.2 (resuelven las críticas y la alta); se agregó `bcryptjs` a la API.
- Quedan 3 avisos moderados de `npm audit` en dependencias transitivas de `vite-plugin-pwa` (workbox-build → glob → minimatch, DoS por patrones); se aceptan porque solo se usan en tiempo de compilación.

## Verificación real
- PostGIS 16-3.4 en Docker: `db:migrate` aplicó `001_init.sql`; segunda ejecución «sin cambios»; `db:seed` aplicó `001_demo.sql`. Conteos: 3 usuarios, 8 puntos, 3 rutas, 3 envíos; 0 geometrías inválidas; SRID 4326; hash bcrypt valida `tracecore123`.
- `npm run lint`, `npm run test:coverage` y `vite build`: ver resultados en el PR.
- No ejecutado: `docker compose up --build` completo ni el workflow en GitHub Actions (se verá en el PR).

## Re-revisión QA: B1 (arranque en frío de `docker compose up`)

- **Causa:** el healthcheck `pg_isready` (socket Unix) aprobaba durante la init temporal de la imagen; la API migraba mientras Postgres se reiniciaba (ECONNREFUSED) y no había `restart`.
- **Corrección:** healthcheck de `db` por TCP (`pg_isready -h 127.0.0.1` + `psql select 1`, `start_period`); `depends_on: service_healthy` (web espera a la API sana); `restart: on-failure` en la API; `db:migrate` reintenta la conexión con retroceso exponencial (8 intentos, 0,5 s a 5 s); puertos del host configurables (`DB_PORT`, `API_PORT`, `WEB_PORT`, `SMTP_PORT`, `MAILPIT_PORT`).
- **Prueba:** `docker compose down -v` y `up -d --build --wait` desde cero, dos veces seguidas (con puertos alternos porque 5432 estaba ocupado por otro proyecto): api, db y mailpit healthy, web 200, `/health` ok, migración y seed aplicados sin ECONNREFUSED, 3 usuarios.
