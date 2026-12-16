# Log: landing pública (#55)

- Agente: claude (Claude Sonnet 5.5), despachado por el coordinador de Orca. Dirigido por José Avila.
- Se creó `LandingPage.jsx` (+ `landing.css` con los tokens existentes) y se montó en `/`, sustituyendo la redirección al login.
- Capturas reales copiadas de `docs/evidencias/capturas` a `apps/web/public` (una convertida a JPEG calidad 80).
- Prueba `apps/web/src/test/landing.test.jsx`: render, botón a `/login`, botón "Ir a mi panel" con sesión.
- Los e2e y las capturas automáticas no dependen de `/`: no requirieron cambios.
- `npm run lint` y `npm test -w apps/web` en verde. Verificación en navegador con Playwright/Chromium en escritorio (1280) y celular (390), sin desbordamiento horizontal; el botón navega a `/login`.
- Evidencias: `docs/evidencias/capturas/2026-12-16-landing-escritorio.png` y `-celular.png`.
