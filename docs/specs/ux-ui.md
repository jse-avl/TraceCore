# UX/UI: pantallas por rol

Principios: móvil primero para el operador; mapa y línea de tiempo como protagonistas para el cliente; densidad de información y filtros para el supervisor. Idioma: español. Accesibilidad: contraste AA, objetivos táctiles ≥ 44 px.

## Operador (PWA, móvil)

| ID | Pantalla | Contenido |
|---|---|---|
| UX-O1 | Inicio de sesión | Email y contraseña; sesión persistente |
| UX-O2 | Escanear | Cámara con lector QR; entrada manual del código como alternativa |
| UX-O3 | Registrar estado | Datos del envío, estado sugerido (siguiente de la secuencia), punto de control, indicador de precisión GPS, botón confirmar |
| UX-O4 | Resultado | Éxito, o rechazo con la regla BR-xx explicada en lenguaje llano |
| UX-O5 | Cola sin conexión | Eventos pendientes de envío y reintentos |

## Cliente (portal web)

| ID | Pantalla | Contenido |
|---|---|---|
| UX-C1 | Inicio de sesión / consulta por código | |
| UX-C2 | Mis envíos | Lista con estado y ETA |
| UX-C3 | Detalle de envío | Mapa Leaflet/OSM (ruta, puntos, posición actual) + línea de tiempo vertical; actualización en vivo |
| UX-C4 | Preferencias de avisos | Correo y push |

## Supervisor (panel web, escritorio)

| ID | Pantalla | Contenido |
|---|---|---|
| UX-S1 | Dashboard | Tarjetas (envíos activos, % a tiempo, alertas abiertas) y gráficas Chart.js (demoras por punto de control, entregas por día) |
| UX-S2 | Envíos | Tabla filtrable; crear envío; generar QR imprimible |
| UX-S3 | Alertas | Bandeja con severidad, reconocer/resolver |
| UX-S4 | Detalle de envío | Igual que UX-C3 más eventos rechazados |
| UX-S5 | Informes | Filtros fecha/ruta/cliente, vista previa, descarga PDF/Excel |

## Navegación

```mermaid
flowchart TD
  L[Login] -->|operador| O2[Escanear] --> O3[Registrar] --> O4[Resultado] --> O2
  L -->|cliente| C2[Mis envíos] --> C3[Detalle + mapa]
  L -->|supervisor| S1[Dashboard] --> S2[Envíos] --> S4[Detalle]
  S1 --> S3[Alertas]
  S1 --> S5[Informes]
```
