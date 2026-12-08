# Evidencias

Material que demuestra el desarrollo con multiagentes de IA y el funcionamiento del sistema (para la entrega y la presentación del 16 dic 2026).

## Estructura y convención

| Carpeta | Contenido | Nombre de archivo |
|---|---|---|
| `capturas/` | Pantallas de la app, CI en verde, PRs, issues, terminal de agentes (PNG) | `<fecha>-<issue>-<descripcion>.png` |
| `logs/` | Extracto del log de la sesión del agente: spec recibida, comandos clave, resultado de pruebas | `<fecha>-<agente>-<tarea>.md` |
| `pruebas/` | Reportes de cobertura y de Playwright | `<fecha>-<tipo>-<descripcion>.<ext>` |

- `<fecha>` en formato `AAAA-MM-DD`; `<issue>` es el número de la issue (`0` para trabajo sin issue); `<descripcion>` en minúsculas con guiones.
- Capturas automáticas (`npm run capturas`, AC-46): `<fecha>-<rol>-<pantalla>-<escritorio|celular>.png`, p. ej. `2026-12-08-operador-ux-o2-escanear-celular.png`. Cada corrida reemplaza las anteriores; usan la API real y el seed, nunca el modo demo.
- Ejemplos: `capturas/2026-12-10-7-pwa-escaneo-qr.png`, `logs/2026-12-08-claude-fundacion.md`.

## Reglas

1. Todo PR de UI guarda sus capturas en `capturas/` y las enlaza en la descripción del PR.
2. Todo PR guarda el log de su tarea en `logs/` y lo enlaza desde `docs/ai-log.md`.
3. No incluir secretos, tokens ni datos personales reales en capturas ni logs.
4. Los reportes de `pruebas/` se regeneran; conservar solo los de las versiones relevantes.
