# Plan de pruebas (ISO/IEC/IEEE 29119)

## 1. Alcance y objetivos

Verificar que cada requisito RF/RNF ([outcome.md](outcome.md)) se cumple, con trazabilidad RF/RNF → BR → AC → prueba ([quality.md](quality.md)). Fuera de alcance: pruebas de penetración externas y de carga alta.

## 2. Niveles y herramientas

| Nivel | Herramienta | Alcance | Dónde |
|---|---|---|---|
| Unitarias | `node:test` (api, mcp, shared), Vitest (web) | Reglas BR-xx, esquemas zod, utilidades | `*/test`, `*.test.js` |
| Integración API | `node:test` + PostgreSQL/PostGIS (servicio en CI) | Endpoints, auth por rol, motor de reglas con BD | `apps/api/test` |
| Contrato | Validación contra `openapi.yaml` | Respuestas conformes al contrato | `apps/api/test` |
| No funcionales | `node:test` con reloj, autocannon o k6, Mailpit API | Latencia, carga ligera, resiliencia, seguridad | `apps/api/test/nfr` |
| e2e | Playwright | Flujo principal (AC-45, issue #18) contra la API real y el build de producción; job `e2e` en `ci.yml`; reporte HTML en `docs/evidencias/pruebas/playwright-report/`. Capturas por rol: AC-46 (`npm run capturas`, issue #19) | `e2e/` |
| Estáticas | ESLint | Todo el monorepo | CI |
| Cobertura | `node --experimental-test-coverage` (api, mcp, shared), `vitest --coverage` (web) | `npm run test:coverage`; artefacto `cobertura` en CI | CI |
| Integridad de BD | PostGIS en CI + `npm run db:migrate` / `db:seed` | AC-65, AC-69, AC-70 | CI |

Convención: el título de cada prueba nombra su AC, p. ej. `test('AC-10: secuencia inválida → BR-01')`.

## 3. Pruebas no funcionales

| ID | Req. | Qué mide y cómo | Umbral | AC |
|---|---|---|---|---|
| NFT-01 | RNF-01 | Se registra un evento con un cliente Socket.IO suscrito. Se compara `recibido_en` (BD) con `emitido_en` del payload y con la hora de recepción en el cliente. 20 repeticiones; se reporta el máximo. | < 60 s (objetivo interno: < 2 s) | AC-19 |
| NFT-02 | RNF-02 | Se crea una alerta con SMTP = Mailpit. Se compara `creada_en` con `notificada_correo_en` y se verifica el mensaje en la API de Mailpit (`/api/v1/messages`). Igual para `notificada_push_en` con FCM simulado (stub). | < 5 min (objetivo interno: < 30 s) | AC-34 |
| NFT-03 | RNF-07 | autocannon (o k6) 20 conexiones × 30 s sobre GET /envios, GET /historial y POST /eventos con datos de seed. | p95 < 500 ms, 0 × 5xx | AC-62 |
| NFT-04 | RNF-06 | Se corta el socket del cliente (fuerza `disconnect`), se registran 3 eventos y se reconecta; el cliente re-suscribe y recupera el historial sin duplicados. | 3/3 eventos, 0 duplicados | AC-63 |
| NFT-05 | RNF-06 | SMTP detenido (Mailpit parado) al crear una alerta: la alerta persiste, hay reintentos y el correo sale al levantar SMTP. | 0 alertas perdidas | AC-35 |
| NFT-06 | RNF-06 | FCM stub devuelve 500/timeout: la alerta persiste y se reintenta; token inválido se elimina. | 0 alertas perdidas | AC-64, AC-37 |
| NFT-07 | RNF-04 | JWT expirado / firma inválida / ausente; 6.º intento de login → 429; hash bcrypt en BD. | 401 / 429 | AC-49..52 |
| NFT-08 | RNF-05 | Matriz rol × ruta: cada rol contra cada endpoint. | 403 donde corresponda | AC-53, AC-54 |
| NFT-09 | RNF-03 | Prueba de propiedades con 200 eventos aleatorios: todo evento persistido cumple las reglas. | 0 violaciones | AC-61 |
| NFT-10 | RNF-11 | Aplicar migración y seed en BD vacía; contar filas y validar geometrías. | 0 filas faltantes, geometrías válidas | AC-65 |

Los reportes se guardan en `docs/evidencias/pruebas/<fecha>-<tipo>-<descripcion>.<ext>`.

## 4. Mapa AC → prueba

| AC | Prueba (archivo previsto) |
|---|---|
| AC-01..03, AC-49..53 | `apps/api/test/auth.test.js`, `roles.test.js` |
| AC-04..06, AC-56 | `apps/api/test/envios.test.js`, `rutas.test.js` |
| AC-07..09, AC-54, AC-55 | `apps/api/test/eventos.test.js` |
| AC-10..16, AC-57..60 | `apps/api/test/reglas/*.test.js` (un archivo por BR) |
| AC-61 | `apps/api/test/reglas/invariante.test.js` |
| AC-17, AC-18 | `apps/api/test/rastreo.test.js` |
| AC-19, AC-20, AC-63 | `apps/api/test/socket.test.js`, `nfr/latencia-socket.test.js`, `nfr/resiliencia.test.js` |
| AC-21..24 | `apps/web` (Vitest) + e2e operador |
| AC-25..27 | `apps/web` (Vitest) + e2e cliente |
| AC-28..30 | `apps/web` (Vitest) + e2e supervisor |
| AC-31, AC-32 | `apps/api/test/dashboards.test.js` |
| AC-33 | e2e a 360 px |
| AC-34, AC-35 | `apps/api/test/alertas-correo.test.js`, `alertas-correo-pg.test.js` |
| AC-36, AC-37, AC-64 | `apps/api/test/push.test.js` |
| AC-38..40 | `apps/api/test/informes.test.js` |
| AC-41..43, AC-66 | `apps/mcp/test/*.test.js` |
| AC-44, AC-68 | `docker compose up -d --build` + `curl` (job de infra, issue #17) |
| AC-65, AC-69, AC-70 | CI (servicio PostGIS) + `apps/api/test/db/migracion.test.js` |
| AC-71 | `.github/workflows/ci.yml` |
| AC-74..77 | `apps/api/test/despliegue.test.js` (HU-21, issue #45); verificación real: `docs/deploy.md` y `npm run smoke -- <url>` |
| AC-67 | `apps/api/test/reglas/precision.test.js` |
| AC-45 | `e2e/flujo-principal.spec.js` |
| AC-46 | `e2e/capturas.spec.js` (`npm run capturas`), `e2e/lib/entorno.test.js` (nombres) |
| AC-47, AC-48 | `apps/api/test/alertas.test.js` |
| AC-62 | `apps/api/test/nfr/carga.autocannon.js` |

## 5. Riesgos

| ID | Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|---|
| R-01 | GPS impreciso o sin permiso en el dispositivo | Alta | Alto | BR-10, aviso de precisión, entrada manual y cola sin conexión |
| R-02 | SMTP/FCM caídos o con credenciales faltantes | Media | Alto | Reintentos, alerta persistente, stub de FCM en pruebas (NFT-05/06) |
| R-03 | Agentes cambian contratos en paralelo y rompen integración | Alta | Alto | Contratos en `packages/shared` + OpenAPI, PR por issue, CI, revisión Calidad |
| R-04 | Reglas con falsos positivos (zonas con GPS ruidoso) | Media | Medio | Umbrales configurables, pruebas con datos de seed, revisión del supervisor |
| R-05 | Pruebas de tiempo inestables (reloj, CI lento) | Media | Medio | Reloj inyectable, umbrales con margen, medir máximo en 20 repeticiones |
| R-06 | Plazo del 16 dic 2026 | Alta | Alto | Backlog priorizado, issues pequeñas, `humano` para bloqueos |
| R-07 | Fuga de secretos o datos reales en capturas y logs | Baja | Alto | `.env.example`, revisión de evidencias, checklist de seguridad |
| R-08 | Migración o seed no probados en PostGIS real | Media | Alto | AC-65 y NFT-10 en CI con servicio `postgis/postgis` |

## 6. Entorno

- **Local/CI:** Node 22, PostgreSQL 16 + PostGIS 3.4 (`postgis/postgis:16-3.4`, servicio en CI), Mailpit para SMTP, FCM simulado con un stub HTTP.
- **Datos:** seed `001_demo.sql` (usuarios `supervisor@`, `operador@`, `cliente@tracecore.test`; envíos TC-0001, TC-0002, TC-0003); cada prueba de integración usa transacciones o una BD limpia.
- **Configuración:** `.env.example`; reloj inyectable en el motor de reglas y en alertas.

## 7. Roles

| Rol | Responsabilidad |
|---|---|
| José Avila (humano) | Dirige, prioriza, aprueba y hace el merge |
| Agentes Claude, Antigravity y OpenCode | Escriben el código y las pruebas de su issue; ejecutan lint y tests antes del PR |
| Bot QA | Ejecuta suites, e2e y reportes de cobertura/Playwright; guarda reportes en `docs/evidencias/pruebas/` |
| Bot Calidad | Revisa el PR contra `quality.md` (matriz y checklist ISO 25010), pide cambios o aprueba |

## 8. Criterios

**Entrada** (para empezar a probar una issue): AC-xx definidos y enlazados en la issue; rama creada desde `develop`; CI y entorno de pruebas disponibles; contratos (`shared`/OpenAPI) acordados.

**Salida** (para cerrar una issue): todos sus AC con prueba automatizada que pasa; `npm run lint` y `npm test` verdes en CI; sin defectos críticos o altos abiertos; matriz de `quality.md` actualizada; checklist de code review completo; evidencias guardadas. **Salida del proyecto:** además, e2e AC-45 verde (pendiente de #18), NFT-01 a NFT-10 pasan y se guardan sus reportes.

**Suspensión:** se detienen las pruebas si CI está roto en `develop`, el entorno (PostGIS/Mailpit) no levanta, el contrato cambió sin actualizar `shared`/OpenAPI, o fallan > 20 % de las pruebas por una causa común. **Reanudación:** causa corregida y CI en verde en `develop`.

## 9. Gestión de defectos

Cada defecto es una issue con etiqueta del módulo, pasos para reproducir, AC o BR afectado y severidad (crítico: bloquea el flujo principal o la seguridad; alto; medio; bajo). Un defecto crítico bloquea el merge.
