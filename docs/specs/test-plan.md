# Plan de pruebas

| Nivel | Herramienta | Alcance | Dónde |
|---|---|---|---|
| Unitarias | `node:test` (api, mcp, shared), Vitest (web) | Reglas BR-xx, esquemas zod, utilidades | `*/test`, `*.test.js` |
| Integración API | `node:test` + PostgreSQL/PostGIS (servicio en CI) | Endpoints, auth por rol, motor de reglas con BD | `apps/api/test` |
| Contrato | Validación contra `openapi.yaml` | Respuestas coinciden con el contrato | `apps/api/test` |
| e2e | Playwright | Flujo principal y capturas por rol (AC-45, AC-46) | `e2e/` |
| Estáticas | ESLint | Todo el monorepo | CI |

## Trazabilidad

Cada prueba nombra el AC que cubre en su título (p. ej. `test('AC-10: secuencia inválida → BR-01')`). Cobertura de reglas: cada BR-xx tiene al menos una prueba positiva y una negativa.

## Datos

Seed de demo (`001_demo.sql`): envíos TC-0001 (en tránsito, con retraso), TC-0002 (creado) y TC-0003 (entregado); usuarios `supervisor@`, `operador@`, `cliente@tracecore.test`.

## Criterios de salida

- `npm run lint` y `npm test` en verde en CI.
- Todos los AC de la historia pasan antes de cerrar su issue.
- Reportes de cobertura y Playwright guardados en `docs/evidencias/pruebas/`.
