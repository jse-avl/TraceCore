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
- **Sin alerta:** BR-07 (422 al crear la ruta), BR-13 (idempotencia) y BR-15 (403 de autorización, sin alerta de negocio).

## Precedencia y códigos HTTP

**400 vs 422.** `400` = el cuerpo no cumple el esquema de `packages/shared` (JSON mal formado, campo ausente, tipo, enum o rango inválido, p. ej. `lat` = 95). `422` = el cuerpo es válido pero viola una regla de negocio `BR-xx`. Las reglas nunca devuelven 400.

**Orden de evaluación** de `POST /envios/{codigo}/eventos` (se devuelve la primera respuesta que aplique; solo se crea la alerta de la regla que rechazó):

| Paso | Comprobación | Respuesta |
|---|---|---|
| 1 | JWT válido | 401 |
| 2 | Rol operador o supervisor (BR-15) | 403 |
| 3 | Esquema del cuerpo | 400 |
| 4 | Envío y punto de control existen | 404 |
| 5 | Punto de control activo (BR-15) | 403 |
| 6 | Duplicado en 60 s (BR-13) | 200 con el evento existente |
| 7 | BR-03, BR-05, BR-04, BR-02, BR-01 (secuencia y tiempo) | 422 |
| 8 | BR-11, BR-08, BR-10, BR-14, BR-09 (ruta, ubicación, distancia) | 422 |
| 9 | BR-12, BR-06 (solo avisos) | 201 con `avisos` |
| 10 | Sin avisos | 201 |

La misma lista está en `PRECEDENCIA_REGLAS` de `packages/shared`.

## Estados

`CREADO → RECOLECTADO → EN_TRANSITO → EN_ADUANA → EN_DISTRIBUCION → ENTREGADO`
(`EN_ADUANA` es opcional: solo si la ruta es internacional.)

## Reglas

| ID | Categoría | Alcance | Regla | Resultado | Alerta |
|---|---|---|---|---|---|
| BR-01 | Secuencia | Evento | El estado debe ser el siguiente de la secuencia; `EN_ADUANA` puede omitirse en rutas nacionales. | Rechazar | INCONSISTENCIA |
| BR-02 | Secuencia | Evento | No se admite repetir ni retroceder a un estado ya registrado, salvo repetir `EN_TRANSITO` en un punto de control distinto. | Rechazar | INCONSISTENCIA |
| BR-03 | Secuencia | Evento | Un envío `ENTREGADO` está cerrado: no admite más eventos. | Rechazar | INCONSISTENCIA |
| BR-04 | Ventana de tiempo | Evento | `registrado_en` no puede ser **anterior al `registrado_en` del último evento** del envío ni estar **más de 2 min en el futuro** (respecto a `recibido_en`). | Rechazar | INCONSISTENCIA |
| BR-05 | Ventana de tiempo | Evento | Un evento sin conexión (PWA) se admite si `recibido_en − registrado_en` ≤ 24 h; **más de 24 h en el pasado** se rechaza. | Rechazar | INCONSISTENCIA |
| BR-06 | Ventana de tiempo | Evento | Si el tiempo entre eventos consecutivos supera el estimado del tramo × 1,5 (o la ETA se pasa por más de 30 min), hay retraso. | Aceptar con alerta | RETRASO |
| BR-07 | Distancia | **Creación de ruta** | La distancia entre dos puntos de control consecutivos de una ruta no puede superar 150 km. No se evalúa en eventos (ver BR-14). | Rechazar creación (422) | — |
| BR-08 | Coherencia de ubicación | Evento | El GPS debe estar a ≤ 200 m del punto de control declarado (`radio_m`). | Rechazar | INCONSISTENCIA |
| BR-09 | Coherencia de ubicación | Evento | La velocidad implícita desde el evento previo no puede superar 120 km/h. | Rechazar | INCONSISTENCIA |
| BR-10 | Coherencia de ubicación | Evento | La precisión del GPS (`precision_m`) debe ser ≤ 100 m. | Rechazar | INCONSISTENCIA |
| BR-11 | Desvío | Evento | El punto de control debe pertenecer a la ruta del envío y respetar su orden. | Rechazar | **DESVIO** |
| BR-12 | Desvío | Evento | Si un evento `EN_TRANSITO` queda a más de 5 km de la línea de la ruta, se acepta pero se alerta. | Aceptar con alerta | DESVIO |
| BR-13 | Idempotencia | Evento | Mismo envío + estado + punto de control en menos de 60 s = duplicado (se devuelve el existente). | Aceptar idempotente | — |
| BR-14 | Distancia | **Evento** | La distancia entre el punto de control del evento previo y el actual no puede superar 150 km + 10 % de tolerancia (165 km). | Rechazar | INCONSISTENCIA |
| BR-15 | Autorización | Petición | Solo `operador` y `supervisor` registran eventos; el punto de control debe estar activo. | Rechazar (403 por rol o por punto inactivo) | — |
| BR-16 | Trazabilidad | Transversal | Todo rechazo y todo aviso se guarda con la regla (`BR-xx`) que lo originó. | — | — |

## Severidad de alertas

| Tipo | Severidad por defecto |
|---|---|
| RETRASO | media (alta si > 2 h) |
| DESVIO | alta |
| INCONSISTENCIA | media |
