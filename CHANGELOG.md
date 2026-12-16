# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y [Versionado Semántico](https://semver.org/lang/es/).

## [Unreleased]

### Agregado
- El mapa «Recorrido» del portal del cliente sigue las calles reales con Leaflet Routing Machine y el servidor público de OSRM; si falla o tarda más de 4 s, cae a la línea recta (#58). [agent:claude]
- Presentación final en PowerPoint (`docs/presentacion/TraceCore.pptx`, 5 láminas con notas del orador), y vistas previas (#49). [agent:claude]
- Se retiran del repo el guion de demo, las preguntas probables y el generador de la presentación, que quedan como material local (#53). [agent:claude]

## [1.0.0] - 2026-12-08

Primera versión entregable de TraceCore (proyecto final, UTP 1GS-241). Agrupa todo lo entregado en los PR #20 a #46 y la documentación final (#47).

### Added
- Landing pública en `/` (lema, problema, usuarios, funciones, capturas reales y botón "Iniciar sesión" / "Ir a mi panel"); ya no redirige al login (#55).
- Monorepo (`apps/api`, `apps/web`, `apps/mcp`, `packages/shared`), Docker Compose (PostGIS, Mailpit, API, web) y CI de GitHub Actions (lint, cobertura, build, carga ligera, e2e).
- API REST + Socket.IO: autenticación JWT con roles, envíos y rutas, registro de eventos con motor de reglas BR-01…BR-16 (PostGIS), rastreo e historial, alertas, dashboards, clientes e informes PDF/Excel.
- Alertas por correo (Nodemailer + Mailpit) y push (FCM con `firebase-admin`) con reintentos.
- Servidor MCP de TraceCore (`consultar_envio`, `listar_alertas`, `generar_informe`).
- Web: sistema de diseño y navegación por rol, PWA del operador (QR, GPS, cola sin conexión), portal del cliente (Leaflet, línea de tiempo en vivo) y panel del supervisor (Chart.js, alertas, QR, informes).
- Pruebas: 277 unitarias/de integración (API 171, web 75, e2e-utils 13, MCP 10, shared 8) y 15 e2e con Playwright; capturas automáticas por rol.
- Despliegue público gratuito en Render (`render.yaml`, `docs/deploy.md`, PR #46): API, web estática y PostgreSQL con PostGIS; push con `FCM_SERVICE_ACCOUNT_BASE64`.
- Documentación: specs coherentes con el código, diagrama de arquitectura final (`docs/architecture/`), README completo, `docs/ai-log.md` consolidado, `docs/entrega.md`.

### Changed
- Correo con Nodemailer en lugar de SendGrid; push con FCM; se agrega el servidor MCP (ver `docs/architecture/cambios.md`).

### Fixed
- Encabezado conserva el nombre tras recargar (#43); respaldo demo solo en desarrollo; UPDATE condicional en alertas; BR-07 dentro de la transacción; hallazgos de QA y Calidad.

Detalle de lo entregado antes del 1.0.0:

### Fixed
- Tras recargar la página el encabezado ya no muestra "Usuario": el nombre se recupera del usuario guardado en el login (#43).
- El respaldo con datos demo y el login `tracecore123` solo existen en desarrollo o con `VITE_MODO_DEMO=true`; en producción se muestra el error. Un 401 cierra la sesión.

### Added
- `npm run capturas` (`e2e/capturas.spec.js`): levanta la API real y el build de producción y guarda en `docs/evidencias/capturas/` una captura de cada pantalla de `ux-ui.md` por rol, en escritorio y celular, con el nombre `<fecha>-<rol>-<pantalla>-<dispositivo>.png` (`AC-46`). Sustituye las capturas antiguas con datos demo.
- e2e con Playwright (`e2e/`, `npm run e2e`): login por rol, escaneo QR con cámara falsa, GPS simulado, cliente en vivo en menos de 1 min, rechazo BR-08 con alerta visible al supervisor y exportación de informe y correo de la alerta en Mailpit (`AC-34`, `AC-45`, `AC-21`..`AC-23`, `AC-27`, `AC-28`, `AC-29`, `AC-33`); job `e2e` en CI y reporte HTML en `docs/evidencias/pruebas/playwright-report/`.
- Panel del supervisor: dashboard con gráficas Chart.js (demoras por punto de control y entregas a tiempo), bandeja de alertas, envíos con QR imprimible e informes con descarga PDF/Excel (`AC-28`, `AC-29`, `AC-30`, `AC-38`..`AC-40`) en `apps/web`.
- Portal del cliente: detalle de envío con mapa Leaflet/OpenStreetMap y línea de tiempo en vivo por Socket.IO, con recuperación al reconectar (`AC-25`, `AC-26`, `AC-27`, `AC-63`) en `apps/web`.
- PWA del operador (`UX-O2` a `UX-O5`): lector QR con cámara (`jsQR`) y entrada manual, sugerencia de siguiente estado, captura GPS con alerta de precisión > 100 m, explicación de reglas `BR-xx` y cola sin conexión (`AC-21..AC-24`).
- Sistema de diseño TraceCore (`tokens.css`, `global.css`), primitivos UI accesibles (`Button`, `Badge`, `Card`, `StatCard`, `Input`, `AlertBanner`, `EmptyState`), `AuthContext` JWT con respaldo demo y navegación protegida por rol (`AC-33`, `RNF-08`) en `apps/web`.
### Changed
- `PATCH /alertas/:id` usa UPDATE condicional (sin carrera entre PATCH simultáneos); BR-07 se valida dentro de la transacción de creación de ruta; `GET /dashboards/demoras` acepta `desde`/`hasta`; `.env.example` documenta `JWT_EXPIRA` y `LOGIN_*` y la API rechaza en producción el `JWT_SECRET` de ejemplo (sugerencias de QA).

### Added
- `GET /clientes` y `GET /dashboards/entregas-por-dia` para el panel del supervisor (#38).
- API de dashboards: `/dashboards/resumen` y `/dashboards/demoras` (#8).
- API de alertas: `GET /alertas` con filtros y `PATCH /alertas/{id}` con emisión de `alerta.actualizada` (#7).
- Tiempo real con Socket.IO: salas por envío y supervisión, eventos con `emitido_en`, medición automatizada de RNF-01 y reconexión sin pérdidas (#6). CORS por `CORS_ORIGINS`, revalidación del token en salas y `alerta.creada` apto para clientes (sugerencias de Calidad).
- Historial y GeoJSON de rastreo por envío (`/historial`, `/rastreo`) con filtro `desde` para reconexión (#5).
- Registro de eventos `POST /envios/{codigo}/eventos` con motor de reglas, alertas persistidas y bus de eventos; `GET /envios` paginado; script de carga autocannon (#3).
- Motor de reglas BR-01…BR-16 con umbrales configurables y distancias PostGIS, sin endpoint aún (#4).
- API de envíos y rutas: `/envios`, `/rutas`, `/puntos-control`; BR-07 al crear rutas; seed con ruta nacional corregida (#2).
- Autenticación JWT con roles (`/auth/login`, `/auth/me`, `/auth/push-suscripciones`), límite de intentos de login y servicio PostGIS en CI (#1).
- Monorepo con npm workspaces: `apps/api`, `apps/web` (PWA), `apps/mcp`, `packages/shared`.
- `docker-compose.yml` (PostGIS, Mailpit, API, web) y CI de GitHub Actions (lint y pruebas).
- Especificaciones en `docs/specs/` (outcome, arquitectura, reglas de negocio BR-xx, API/OpenAPI, modelo de datos, criterios de aceptación AC-xx, plan de pruebas, UX/UI).
- Migración inicial PostGIS y seed de demo con rutas en Panamá.
- `AGENTS.md`, `skills/` (commits, ai-log, pr) y carpeta `docs/evidencias/`.
- Bitácora de IA `docs/ai-log.md`.
- Requisitos RF-xx/RNF-xx (ISO 29148), `docs/specs/quality.md` (matriz de trazabilidad y checklist ISO 25010), pruebas no funcionales y plan ISO 29119, AC-49..66.
- Prueba de integración `apps/api/test/migracion.test.js` (AC-65) para validar migración/seed en PostGIS.

### Changed
- `docker-compose.yml`: healthchecks de DB/API y variables SMTP/FCM para `docker compose up`.
- CI (`.github/workflows/ci.yml`): servicio PostGIS y aplicación de migración/seed antes de `npm test`.
- `README.md`: sección de despliegue local/CI.

### Added (QA)
- Runner de migraciones y seed (`npm run db:migrate`, `npm run db:seed`) con tablas de control; `.dockerignore`; AC-67..71.

### Changed
- AC-11 coherente con BR-04/BR-05; BR-07 devuelve 422; punto de control inactivo devuelve 403 (BR-15); precedencia de reglas y criterio 400 vs 422.
- OpenAPI: eventos con 200/400/401/403/404/422 y `/health` fuera de `/api/v1`.
- CI: servicio PostGIS, migración y seed, cobertura y `vite build`.
- Compose: healthcheck TCP de db, `service_healthy`, `restart: on-failure` y reintentos con backoff en `db:migrate`; puertos del host configurables.
- Dependencias: `zod` 4, `vitest` 5; se agrega `bcryptjs`.
- `business-rules.md`: alcance (evento/ruta) y tipo de alerta por regla; BR-07 solo al crear la ruta y BR-14 en cada evento.
- `alertas`: columnas `notificada_correo_en`, `notificada_push_en` e `intentos_notificacion`.
