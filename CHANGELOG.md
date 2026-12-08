# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y [Versionado Semántico](https://semver.org/lang/es/).

## [Unreleased]

### Added
- PWA del operador (`UX-O2` a `UX-O5`): lector QR con cámara (`jsQR`) y entrada manual, sugerencia de siguiente estado, captura GPS con alerta de precisión > 100 m, explicación de reglas `BR-xx` y cola sin conexión (`AC-21..AC-24`).
- Sistema de diseño TraceCore (`tokens.css`, `global.css`), primitivos UI accesibles (`Button`, `Badge`, `Card`, `StatCard`, `Input`, `AlertBanner`, `EmptyState`), `AuthContext` JWT con respaldo demo y navegación protegida por rol (`AC-33`, `RNF-08`) en `apps/web`.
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
