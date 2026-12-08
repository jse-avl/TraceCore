# 2026-12-08 - claude - capturas-automaticas

## Especificación recibida
Issue #19 (HU-18): script `npm run capturas`, una captura por pantalla de ux-ui.md y rol, escritorio y celular, con la API real y datos del seed. AC-46.

## Comandos clave
- Rama `feature/19-capturas-automaticas` con la infraestructura del PR #41 fusionada.
- `npm run capturas` (levanta PostGIS + Mailpit en Docker, API y build de producción de la web), `npm run lint`, `npm test`.

## Resultado
- 6 pruebas pasan (3 roles × 2 dispositivos); 28 PNG. Revisadas visualmente el dashboard de escritorio y la cola sin conexión en celular: datos reales ("En vivo", alertas reales).

## Problemas y resolución
- El encabezado de la pantalla de envíos del supervisor es "Gestión de envíos" (el selector inicial era erróneo).
- Hallazgo (no corregido aquí): tras recargar la página el encabezado muestra "Usuario" en lugar del nombre, porque el JWT no incluye `nombre`. Se registra como issue aparte.
- Las capturas de mapas dependen de los teselas de OpenStreetMap (red); se espera a que carguen y, si no hay red, se capturan sin ellas.
