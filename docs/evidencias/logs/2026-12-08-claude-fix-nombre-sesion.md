# 2026-12-08 - claude - fix-nombre-sesion

## Especificación recibida
Issue #43: al restaurar la sesión desde el JWT se usaba `payload.nombre`, que el token no incluye.

## Comandos clave
- `npx eslint apps/web`, `npm test -w apps/web` (75 pruebas verdes).

## Problemas y resolución
- Detectado en las capturas del #19 (supervisor tras `page.goto`). Se guarda el usuario del login en `localStorage` y se usa solo si su `id` coincide con el `sub` del token.
- Sin verificar en navegador real tras el cambio; es UI sin cambio visual nuevo, por eso no se añaden capturas.
