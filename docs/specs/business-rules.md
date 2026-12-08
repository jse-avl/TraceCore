# Reglas de negocio (motor de reglas)

Cada evento pasa por todas las reglas antes de entrar al historial (RNF-03: 100 %). Los umbrales son configurables (valores por defecto entre paréntesis).

## Resultados y alertas

| Resultado | Efecto en el historial | Alerta que se crea |
|---|---|---|
| **Rechazar** | No entra a `eventos`; la API responde 422 con el ID `BR-xx` | La indicada en la columna «Alerta» de cada regla (se guarda en `alertas` con `evento_id` nulo) |
| **Aceptar con alerta** | Entra al historial | La indicada en la columna «Alerta» |
| **Aceptar** | Entra al historial | Ninguna |

Resumen por tipo de alerta:

- **INCONSISTENCIA:** todo rechazo por secuencia, tiempo, ubicación o distancia (BR-01, 02, 03, 04, 05, 08, 09, 10, 14).
- **DESVIO:** BR-11 (rechazo por punto fuera de ruta) y BR-12 (aceptado con alerta).
- **RETRASO:** BR-06 (aceptado con alerta).
- **Sin alerta:** BR-07 (error de validación al crear la ruta), BR-13 (idempotencia) y BR-15 (error de autorización 403/422 sin alerta de negocio).

## Estados

`CREADO → RECOLECTADO → EN_TRANSITO → EN_ADUANA → EN_DISTRIBUCION → ENTREGADO`
(`EN_ADUANA` es opcional: solo si la ruta es internacional.)

## Reglas

| ID | Categoría | Alcance | Regla | Resultado | Alerta |
|---|---|---|---|---|---|
| BR-01 | Secuencia | Evento | El estado debe ser el siguiente de la secuencia; `EN_ADUANA` puede omitirse en rutas nacionales. | Rechazar | INCONSISTENCIA |
| BR-02 | Secuencia | Evento | No se admite repetir ni retroceder a un estado ya registrado, salvo repetir `EN_TRANSITO` en un punto de control distinto. | Rechazar | INCONSISTENCIA |
| BR-03 | Secuencia | Evento | Un envío `ENTREGADO` está cerrado: no admite más eventos. | Rechazar | INCONSISTENCIA |
| BR-04 | Ventana de tiempo | Evento | `registrado_en` no puede estar más de 2 min en el futuro ni ser anterior al último evento del envío. | Rechazar | INCONSISTENCIA |
| BR-05 | Ventana de tiempo | Evento | Un evento sin conexión (PWA) se admite si llega dentro de 24 h de su `registrado_en`. | Rechazar | INCONSISTENCIA |
| BR-06 | Ventana de tiempo | Evento | Si el tiempo entre eventos consecutivos supera el estimado del tramo × 1,5 (o la ETA se pasa por más de 30 min), hay retraso. | Aceptar con alerta | RETRASO |
| BR-07 | Distancia | **Creación de ruta** | La distancia entre dos puntos de control consecutivos de una ruta no puede superar 150 km. No se evalúa en eventos (ver BR-14). | Rechazar creación (400) | — |
| BR-08 | Coherencia de ubicación | Evento | El GPS debe estar a ≤ 200 m del punto de control declarado (`radio_m`). | Rechazar | INCONSISTENCIA |
| BR-09 | Coherencia de ubicación | Evento | La velocidad implícita desde el evento previo no puede superar 120 km/h. | Rechazar | INCONSISTENCIA |
| BR-10 | Coherencia de ubicación | Evento | La precisión del GPS (`precision_m`) debe ser ≤ 100 m. | Rechazar | INCONSISTENCIA |
| BR-11 | Desvío | Evento | El punto de control debe pertenecer a la ruta del envío y respetar su orden. | Rechazar | **DESVIO** |
| BR-12 | Desvío | Evento | Si un evento `EN_TRANSITO` queda a más de 5 km de la línea de la ruta, se acepta pero se alerta. | Aceptar con alerta | DESVIO |
| BR-13 | Idempotencia | Evento | Mismo envío + estado + punto de control en menos de 60 s = duplicado (se devuelve el existente). | Aceptar idempotente | — |
| BR-14 | Distancia | **Evento** | La distancia entre el punto de control del evento previo y el actual no puede superar 150 km + 10 % de tolerancia (165 km). | Rechazar | INCONSISTENCIA |
| BR-15 | Autorización | Petición | Solo `operador` y `supervisor` registran eventos; el punto de control debe estar activo. | Rechazar (403 por rol, 422 por punto inactivo) | — |
| BR-16 | Trazabilidad | Transversal | Todo rechazo y todo aviso se guarda con la regla (`BR-xx`) que lo originó. | — | — |

## Severidad de alertas

| Tipo | Severidad por defecto |
|---|---|
| RETRASO | media (alta si > 2 h) |
| DESVIO | alta |
| INCONSISTENCIA | media |
