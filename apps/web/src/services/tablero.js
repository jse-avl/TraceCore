/** Preparación de datos para el dashboard del supervisor (AC-28). Lógica pura, sin React ni Chart.js. */

/** Texto del indicador de entregas a tiempo; la API devuelve null si aún no hay entregas con ETA. */
export function formatearPorcentaje(pct) {
  if (pct === null || pct === undefined) return 'Sin datos';
  return `${Number.isInteger(pct) ? pct : pct.toFixed(1)}%`;
}

/** Demoras por punto de control ordenadas de mayor a menor y marcadas si superan el umbral. */
export function prepararDemoras(demoras, umbralMin = 60) {
  const ordenadas = [...demoras].sort((a, b) => b.demora_min_promedio - a.demora_min_promedio);
  return {
    etiquetas: ordenadas.map((d) => d.punto_control),
    valores: ordenadas.map((d) => Math.round(d.demora_min_promedio * 10) / 10),
    llegadas: ordenadas.map((d) => d.llegadas),
    sobreUmbral: ordenadas.map((d) => d.demora_min_promedio > umbralMin),
    umbralMin,
  };
}

/** Datos del anillo de entregas a tiempo: a tiempo vs. con demora. */
export function prepararCumplimiento(pct) {
  if (pct === null || pct === undefined) return { aTiempo: 0, conDemora: 0, hayDatos: false };
  const aTiempo = Math.min(100, Math.max(0, pct));
  return { aTiempo, conDemora: Math.round((100 - aTiempo) * 10) / 10, hayDatos: true };
}

/** Serie de alertas por tipo para un resumen rápido. */
export function contarPor(items, campo) {
  return items.reduce((acc, i) => ({ ...acc, [i[campo]]: (acc[i[campo]] ?? 0) + 1 }), {});
}
