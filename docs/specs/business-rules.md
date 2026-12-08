# Reglas de negocio (motor de reglas)

Cada evento pasa por todas las reglas antes de entrar al historial (indicador: 100 %). Resultado: **rechazar** (no entra al historial, se crea alerta `INCONSISTENCIA`), **aceptar con alerta** (entra y se crea alerta) o **aceptar**.
Los umbrales son configurables (valores por defecto entre paréntesis).

## Estados

`CREADO → RECOLECTADO → EN_TRANSITO → EN_ADUANA → EN_DISTRIBUCION → ENTREGADO`
(`EN_ADUANA` es opcional: solo si la ruta es internacional.)

| ID | Categoría | Regla | Resultado |
|---|---|---|---|
| BR-01 | Secuencia | El estado del evento debe ser el siguiente de la secuencia; `EN_ADUANA` puede omitirse en rutas nacionales (`EN_TRANSITO → EN_DISTRIBUCION`). | Rechazar |
| BR-02 | Secuencia | No se admite repetir ni retroceder a un estado ya registrado, salvo repetir `EN_TRANSITO` en un punto de control distinto. | Rechazar |
| BR-03 | Secuencia | Un envío `ENTREGADO` está cerrado: no admite más eventos. | Rechazar |
| BR-04 | Ventana de tiempo | `registrado_en` no puede estar más de 2 min en el futuro ni ser anterior al último evento del envío. | Rechazar |
| BR-05 | Ventana de tiempo | Un evento sin conexión (PWA) se admite si llega dentro de 24 h de su `registrado_en`; pasado ese plazo se rechaza. | Rechazar |
| BR-06 | Ventana de tiempo | Si el tiempo entre eventos consecutivos supera el tiempo estimado del tramo × 1,5 (o la ETA se pasa por más de 30 min), el envío se marca con retraso. | Aceptar con alerta `RETRASO` |
| BR-07 | Distancia | La distancia entre dos puntos de control consecutivos de una ruta no puede superar 150 km (validación al crear la ruta, ver BR-14 para el evento). | Rechazar creación de ruta |
| BR-08 | Coherencia de ubicación | La ubicación GPS del evento debe estar a ≤ 200 m del punto de control declarado (`radio_m` del punto). | Rechazar |
| BR-09 | Coherencia de ubicación | La velocidad implícita entre el evento previo y el actual no puede superar 120 km/h. | Rechazar |
| BR-10 | Coherencia de ubicación | La precisión del GPS (`precision_m`) debe ser ≤ 100 m. | Rechazar |
| BR-11 | Desvío | El punto de control del evento debe pertenecer a la ruta del envío y respetar el orden de la ruta. | Rechazar + alerta `DESVIO` |
| BR-12 | Desvío | Si un evento `EN_TRANSITO` queda a más de 5 km de la línea de la ruta, se acepta pero se alerta. | Aceptar con alerta `DESVIO` |
| BR-13 | Idempotencia | Dos eventos con mismo envío + estado + punto de control en menos de 60 s se tratan como duplicado (se devuelve el existente). | Aceptar idempotente |
| BR-14 | Distancia | La distancia entre el punto de control previo registrado y el actual no puede superar 150 km más 10 % de tolerancia. | Rechazar |
| BR-15 | Autorización | Solo `operador` (y `supervisor`) registra eventos; el punto de control debe estar activo. | Rechazar (403/422) |
| BR-16 | Trazabilidad | Todo rechazo y todo aviso se guarda con la regla (`BR-xx`) que lo originó. | — |

## Severidad de alertas

| Tipo | Severidad por defecto |
|---|---|
| RETRASO | media (alta si > 2 h) |
| DESVIO | alta |
| INCONSISTENCIA | media |
