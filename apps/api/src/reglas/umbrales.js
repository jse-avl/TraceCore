/** Umbrales configurables del motor de reglas (docs/specs/business-rules.md). */
export const UMBRALES_POR_DEFECTO = Object.freeze({
  duplicado_s: 60, // BR-13
  futuro_max_min: 2, // BR-04
  offline_max_h: 24, // BR-05
  retraso_factor: 1.5, // BR-06
  retraso_eta_min: 30, // BR-06
  retraso_alta_min: 120, // severidad alta si la demora supera 2 h
  radio_defecto_m: 200, // BR-08 si el punto no define radio_m
  velocidad_max_kmh: 120, // BR-09
  velocidad_dist_min_m: 500, // BR-09: por debajo de esta distancia el ruido GPS no cuenta como desplazamiento
  precision_max_m: 100, // BR-10
  desvio_max_m: 5000, // BR-12
  distancia_max_m: 165_000, // BR-14 (150 km + 10 %)
});
