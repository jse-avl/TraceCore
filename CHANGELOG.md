# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y [Versionado Semántico](https://semver.org/lang/es/).

## [Unreleased]

### Added
- API de dashboards: `/dashboards/resumen` y `/dashboards/demoras` (#8).
- API de alertas: `GET /alertas` con filtros y `PATCH /alertas/{id}` con emisión de `alerta.actualizada` (#7).
- Tiempo real con Socket.IO: salas por envío y supervisión, eventos con `emitido_en`, medición automatizada de RNF-01 y reconexión sin pérdidas (#6).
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

### Changed
- `business-rules.md`: alcance (evento/ruta) y tipo de alerta por regla; BR-07 solo al crear la ruta y BR-14 en cada evento.
- `alertas`: columnas `notificada_correo_en`, `notificada_push_en` e `intentos_notificacion`.
