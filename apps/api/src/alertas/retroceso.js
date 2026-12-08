// Retroceso exponencial para reintentos de notificación (RNF-06).
export const BASE_MS = 5_000;
export const TOPE_MS = 5 * 60_000;
export const MAX_INTENTOS = 8;

/** Espera antes del siguiente intento, dado el número de intentos fallidos acumulados. */
export function calcularRetroceso(intentos, base = BASE_MS, tope = TOPE_MS) {
  if (intentos <= 0) return 0;
  return Math.min(tope, base * 2 ** (intentos - 1));
}
