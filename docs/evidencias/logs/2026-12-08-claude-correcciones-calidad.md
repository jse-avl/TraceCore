# Log: correcciones del bot Calidad al PR #20

- **Fecha:** 2026-12-08 · **Agente:** claude (Claude Sonnet 5.5) · Dirigido por: José Avila · **Rama:** `feature/0-fundacion`

## Especificación recibida (resumen)
1. ISO 29148: IDs RF/RNF en outcome.md y `quality.md` (matriz RF/RNF→BR→AC→issue→prueba + checklist ISO 25010).
2. Seguridad: AC de JWT expirado/firma inválida/ausente, bcrypt, límite de login, 403 por rol; AC para BR-15.
3. Rendimiento y fiabilidad: medición automatizada de < 1 min y < 5 min; pruebas no funcionales (latencia, carga, reconexión, caída SMTP/FCM).
4. ISO 29119 en test-plan; AC para BR-02, 03, 07, 13, 14, 15; no bloqueantes (alertas por rechazo, alcance BR-07/BR-14, AC-13, AC para migración/seed).

## Decisiones
- AC nuevos desde AC-49 para no renumerar los existentes; AC-10 queda solo con BR-01 y BR-02/03 tienen AC-57/58.
- Para medir RNF-02 se añadieron `notificada_correo_en`, `notificada_push_en` e `intentos_notificacion` en `alertas` (migración y data-model).
- Límite de login: 5 intentos fallidos en 15 min por IP+email → 429. Umbrales de carga (20 conexiones, p95 < 500 ms) son propuestos y revisables.
- BR-14 (165 km entre eventos) y BR-07 (150 km al crear la ruta) quedan con alcance distinto.

## Resultado
- `npm run lint` y `npm test`: en verde (sin cambios de código salvo la migración SQL, que no se ejecutó contra PostgreSQL real; lo cubre AC-65 en #17).
- Issues actualizadas con los nuevos AC: #1, #2, #3, #4, #6, #13, #14, #16, #17.
