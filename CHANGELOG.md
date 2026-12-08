# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y [Versionado Semántico](https://semver.org/lang/es/).

## [Unreleased]

### Added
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

### Changed
- `business-rules.md`: alcance (evento/ruta) y tipo de alerta por regla; BR-07 solo al crear la ruta y BR-14 en cada evento.
- `alertas`: columnas `notificada_correo_en`, `notificada_push_en` e `intentos_notificacion`.
