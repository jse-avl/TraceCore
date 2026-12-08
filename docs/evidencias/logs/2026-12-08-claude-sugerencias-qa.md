# 2026-12-08 · claude · Sugerencias de QA

- `actualizarAlerta`: el UPDATE ahora es condicional (`AND a.estado = <leído>`); si otro PATCH ganó la carrera, se reevalúa con el estado nuevo (idempotente o 409) y no se emite de más.
- `.env.example`: añadidos `JWT_EXPIRA`, `LOGIN_MAX_INTENTOS`, `LOGIN_VENTANA_MS`. En producción la API no arranca sin `JWT_SECRET` ni con el valor de ejemplo (nunca cae a `dev-secret`).
- BR-07: la validación de distancias y el INSERT de la ruta comparten transacción, con `FOR SHARE` sobre los puntos de control.
- `GET /dashboards/demoras`: parámetros opcionales `desde`/`hasta` (validados en `packages/shared`, 400 si inválidos o desde > hasta); spec actualizada.
- Verificación: `npm run lint` y `npm test` en verde con PostGIS 16-3.4 real (132 pruebas API, 0 fallos).
