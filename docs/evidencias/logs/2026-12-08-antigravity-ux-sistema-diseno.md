# Sesión de IA — Issue #12: Sistema de diseño y navegación por rol (UX)

- **Fecha:** 2026-12-08
- **Agente:** Antigravity (Gemini 4 Hydrogen)
- **Dirigido por:** José Avila
- **Issue / PR:** #12

## Especificación recibida

Implementar `[HU-11] Sistema de diseño y navegación por rol (UX)` (`AC-33`, `RNF-08`, `docs/specs/ux-ui.md`):
- Tokens visuales en español con contraste WCAG AA y objetivos táctiles ≥ 44 px.
- Primitivos reutilizables (`Button`, `Badge`, `Card`, `StatCard`, `Input`, `Select`, `Textarea`, `AlertBanner`, `EmptyState`).
- Enrutamiento protegido por rol con JWT (`operador`, `cliente`, `supervisor`) y `AppShell` responsivo (360 px móvil con barra inferior y escritorio/proyector con barra lateral).
- Respaldo de autenticación demo basado en `001_demo.sql` y `openapi.yaml` mientras se integran las PRs de API.

## Comandos ejecutados

- `npm install -w apps/web react-router-dom lucide-react`
- `npm install -D -w apps/web jsdom @testing-library/react @testing-library/jest-dom`
- `npm run lint`
- `npm test`
- `npm run build -w apps/web`
- Verificación visual en navegador Orca a 360×800 (móvil) y 1280×800 (escritorio), comprobando `scrollWidth === innerWidth` y 0 errores de consola.

## Resultado de pruebas

- `npm run lint`: en verde (0 errores).
- `npm test`: `@tracecore/api` (1), `@tracecore/mcp` (1), `@tracecore/shared` (2), `@tracecore/web` (7 pruebas: `App.test.js` + 6 pruebas en `navegacionRol.test.jsx` cubriendo `AC-33`).
- `npm run build -w apps/web`: compilado con Vite + generación de Service Worker PWA.

## Problemas encontrados y resolución

1. `@testing-library/jest-dom/vitest` falló por hoisting de npm workspaces al intentar resolver `vitest` desde la raíz; se resolvió importando `@testing-library/jest-dom/matchers` y extendiendo `expect` en `apps/web/src/test/setup.js`.
2. `AppShell` devolvía `null` antes de que `RutaProtegida` redirigiera usuarios sin sesión; se corrigió devolviendo `<Navigate to="/login" replace />` en `AppShell` y añadiendo `<nav aria-label="Navegación principal">` dentro del `<aside>`.
3. En la primera captura a 360 px, la insignia `Demo local` comprimía ligeramente el botón de cierre de sesión; se ocultó `.tc-demo-badge` por debajo de 440 px y se redujo el padding de `.tc-topbar`.
