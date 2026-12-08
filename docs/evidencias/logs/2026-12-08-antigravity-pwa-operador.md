# Sesión de IA — Issue #9: PWA del operador (QR + GPS + offline)

- **Fecha:** 2026-12-08
- **Agente:** Antigravity (Gemini 4 Hydrogen)
- **Dirigido por:** José Avila
- **Issue / PR:** #9

## Especificación recibida

Implementar `[HU-07] PWA del operador: escaneo QR y GPS` (`AC-21`, `AC-22`, `AC-23`, `AC-24`, `UX-O2..UX-O5`):
- Escaneo QR por cámara (`jsQR` + `BarcodeDetector`) y entrada manual alternativa con sugerencia del siguiente estado válido (`@tracecore/shared`).
- Captura de ubicación GPS con indicador de precisión y advertencia previa si `precision_m > 100 m` (`BR-10`).
- Explicación en lenguaje llano al recibir rechazos `BR-xx` (422).
- Cola local sin conexión conservando `registrado_en` y sincronización al recuperar la red.

## Comandos ejecutados

- `npm install -w apps/web jsqr`
- `npm run lint`
- `npm test`
- `npm run build -w apps/web`
- Verificación interactiva en navegador Orca (360×800): escaneo simulado `TC-0001`, rechazo `BR-08` a 1,6 km y encolado offline con marca original.

## Resultado de pruebas

- `npm run lint`: en verde.
- `npm test`: `@tracecore/web` (13 pruebas pasando: `cola.test.js` 2, `operador.test.jsx` 4, `navegacionRol.test.jsx` 6, `App.test.js` 1), más `@tracecore/api` (1), `@tracecore/mcp` (1) y `@tracecore/shared` (2).
- `npm run build -w apps/web`: compilado con Vite + Service Worker PWA.

## Problemas encontrados y resolución

1. En `operador.test.jsx`, `TC-0002` aparecía tanto en el botón de simulación como en el encabezado de la tarjeta resultante; se especificó `getByRole('heading', { name: /TC-0002/i })`.
2. En la verificación automática del navegador, navegar con `window.location.href` restablecía el viewport móvil, por lo que se aplicó `orca viewport` tras cada navegación.
