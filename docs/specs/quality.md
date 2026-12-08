# Calidad: trazabilidad y revisión de código

Marcos de referencia: ISO/IEC/IEEE 29148 (requisitos), ISO/IEC 25010 (calidad del producto), ISO/IEC/IEEE 29119 (pruebas, ver [test-plan.md](test-plan.md)).

## Matriz de trazabilidad

Las pruebas indicadas son las **previstas** (se crean en la issue correspondiente; el título de cada prueba incluye su AC).

| Requisito | BR | AC | Issue | Prueba prevista |
|---|---|---|---|---|
| RF-01 Auth y roles | BR-15 | AC-01..03, AC-49..53 | #1 | `apps/api/test/auth.test.js`, `e2e/flujo-principal.spec.js` (AC-33) |
| RF-02 Envíos y rutas | BR-07 | AC-04..06, AC-56 | #2 | `apps/api/test/envios.test.js` |
| RF-03 Registro de evento | BR-13, BR-15 | AC-07..09, AC-54, AC-55 | #3 | `apps/api/test/eventos.test.js` |
| RF-03 PWA operador (QR/GPS) | BR-10 | AC-21..23 | #9 | `apps/web/src/test/operador.test.jsx`, `e2e/flujo-principal.spec.js` |
| RF-04 Validación | BR-01..06, BR-08..12, BR-14, BR-16 | AC-10..16, AC-57..60, AC-67 | #4 | `apps/api/test/reglas.test.js`, `motor.postgis.test.js` |
| RNF-03 100 % validados | todas | AC-61 | #4 | `apps/api/test/propiedades.test.js` |
| RF-05 Rastreo | — | AC-17, AC-18, AC-25, AC-26 | #5, #10 | `apps/api/test/rastreo.test.js`, `e2e/flujo-principal.spec.js` |
| RF-06 Tiempo real | — | AC-19, AC-20, AC-27, AC-63 | #6, #10 | `apps/api/test/tiempo-real.test.js`, `e2e/flujo-principal.spec.js` (AC-27) |
| RNF-01 < 1 min | — | AC-19 | #6 | `apps/api/test/tiempo-real.test.js` (evidencia `docs/evidencias/pruebas/2026-12-08-nft01-latencia-socketio.json`) |
| RF-07 Alertas (API) | BR-16 | AC-47, AC-48 | #7 | `apps/api/test/alertas.test.js`, `e2e/flujo-principal.spec.js` (AC-47) |
| RF-07 Correo | — | AC-34, AC-35 | #13 | `apps/api/test/alertas-correo-pg.test.js`, `e2e/flujo-principal.spec.js` (correo en Mailpit) |
| RF-07 Push | — | AC-36, AC-37, AC-64 | #14 | `apps/api/test/alertas-push.test.js` |
| RNF-02 < 5 min | — | AC-34 | #13 | `apps/api/test/alertas-correo-pg.test.js` |
| RF-08 Dashboards | — | AC-28, AC-29, AC-30, AC-31, AC-32 | #8, #11 | `apps/api/test/dashboards.test.js`, `e2e/flujo-principal.spec.js` |
| RF-09 Informes | — | AC-38..40 | #15 | `apps/api/test/informes.test.js`, `e2e/flujo-principal.spec.js` (exportación PDF/Excel) |
| RF-10 MCP | — | AC-41..43 | #16 | `apps/mcp/test/server.test.js`, `tools.test.js` |
| RF-11 Sin conexión | BR-05 | AC-24 | #9 | `apps/web/src/test/cola.test.js`, `colaFiabilidad.test.js` |
| RNF-04 Autenticidad | — | AC-49..52 | #1 | `apps/api/test/auth.test.js` |
| RNF-05 Confidencialidad | BR-15 | AC-03, AC-05, AC-20, AC-53, AC-54 | #1, #2, #3, #6 | `apps/api/test/panel.test.js` |
| RNF-06 Fiabilidad | — | AC-35, AC-63, AC-64, AC-75, AC-76 | #6, #13, #14, #45 | `apps/api/test/alertas-correo.test.js`, `alertas-push.test.js`, `tiempo-real.test.js`, `apps/api/test/despliegue.test.js` |
| RNF-07 Carga ligera | — | AC-62 | #3 | `apps/api/scripts/carga.js` (`npm run carga -w apps/api`) |
| RNF-08 Usabilidad | — | AC-33 | #12 | `e2e/flujo-principal.spec.js` (360 px) |
| RNF-09 MCP mínimo privilegio | — | AC-66 | #16 | `apps/mcp/test/server.test.js` |
| RNF-10 Operación | — | AC-44, AC-68, AC-71, AC-45, AC-74, AC-77 | #17, #18, #45 | CI, `docker compose`, `e2e/flujo-principal.spec.js` (job `e2e`), `apps/api/test/despliegue.test.js`, `npm run smoke` |
| RNF-11 Integridad de datos | — | AC-65, AC-69, AC-70 | #17 | `apps/api/test/migracion.test.js` |
| (evidencias) | — | AC-46 | #19 | `e2e/capturas.spec.js` |

Cobertura de reglas: cada BR-xx aparece en al menos un AC. BR-01 (AC-10), BR-02 (AC-57), BR-03 (AC-58), BR-04/05 (AC-11, AC-59), BR-06 (AC-15), BR-07 (AC-56), BR-08 (AC-12), BR-10 (AC-67), BR-09 (AC-13), BR-11 (AC-14), BR-12 (AC-16), BR-13 (AC-09), BR-14 (AC-60), BR-15 (AC-54, AC-55), BR-16 (AC-16, AC-47).

## Checklist de code review (ISO/IEC 25010)

Úsalo en cada PR (humano, agente revisor y bot Calidad). Marca N/A con justificación.

**Adecuación funcional**
- [ ] El PR cumple todos los AC-xx de su issue y no rompe otros.
- [ ] Las reglas BR-xx se aplican como en `business-rules.md` (alcance, resultado y tipo de alerta).
- [ ] Contratos alineados: `packages/shared`, `openapi.yaml` y `api.md`.

**Eficiencia de desempeño**
- [ ] Sin consultas N+1; índices usados en filtros e historial; geometrías con GiST.
- [ ] Los presupuestos RNF-01, RNF-02 y RNF-07 siguen cumpliéndose (prueba no funcional ejecutada si se tocó la ruta crítica).

**Compatibilidad**
- [ ] Versiones de Node/Postgres/PostGIS según `package.json` y `docker-compose.yml`; formato de fechas ISO 8601 UTC.

**Usabilidad**
- [ ] 360 px, contraste AA, objetivos ≥ 44 px, mensajes de error en español y comprensibles (RNF-08).

**Fiabilidad**
- [ ] Fallos de SMTP/FCM/red no pierden alertas ni eventos; reintentos con retroceso; operaciones idempotentes donde aplique.
- [ ] Errores manejados con códigos HTTP correctos (400/401/403/404/422/429).

**Seguridad**
- [ ] Autenticación y autorización en toda ruta nueva (REST y Socket.IO); aislamiento entre clientes.
- [ ] Entradas validadas con zod; consultas parametrizadas; sin secretos en el código, logs ni capturas.
- [ ] Contraseñas con bcrypt; JWT con expiración; sin datos sensibles en el payload.

**Mantenibilidad**
- [ ] `npm run lint` y `npm test` verdes; pruebas nombran el AC que cubren.
- [ ] Funciones pequeñas, sin duplicación; CHANGELOG y docs actualizados.

**Portabilidad**
- [ ] Funciona con `docker compose up` y sin Docker usando `.env.example`.

**Proceso**
- [ ] Commits según `AGENTS.md`, entrada en `docs/ai-log.md` y log en `docs/evidencias/logs/`; capturas enlazadas en PR de UI.
