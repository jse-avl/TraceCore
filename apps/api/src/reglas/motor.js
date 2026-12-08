import { PRECEDENCIA_REGLAS } from '@tracecore/shared';
import { reglaPuntoActivo, reglasDeEvento, avisosPorId } from './reglas.js';
import { UMBRALES_POR_DEFECTO } from './umbrales.js';
import { cargarContexto } from './contexto.js';

/**
 * Evalúa un evento contra todas las reglas (RNF-03: ningún evento entra al historial sin pasar por aquí).
 *
 * Resultados:
 *  - `{ resultado: 'duplicado', existente }`  BR-13: se devuelve el evento existente.
 *  - `{ resultado: 'rechazado', rechazo }`    primera regla incumplida (BR-xx, tipo de alerta, severidad, mensaje).
 *  - `{ resultado: 'aceptado', avisos }`      cumple todo; `avisos` puede traer BR-06 / BR-12.
 */
export function evaluar(ctx) {
  const c = { ...ctx, umbrales: { ...UMBRALES_POR_DEFECTO, ...ctx.umbrales } };

  // Pasos 4-5 de la precedencia: el punto de control existe (404) y está activo (403, BR-15).
  const inactivo = reglaPuntoActivo(c);
  if (inactivo) return { resultado: 'rechazado', rechazo: inactivo };

  // Paso 6, BR-13: mismo envío + estado + punto en menos de 60 s → idempotente.
  const existente = c.previos.find(
    (p) => p.estado === c.evento.estado && p.punto_control_id === c.evento.punto_control_id &&
      c.ahora - p.recibido_en < c.umbrales.duplicado_s * 1000,
  );
  if (existente) return { resultado: 'duplicado', existente };

  // Pasos 7-8: reglas de rechazo en el orden de PRECEDENCIA_REGLAS (la primera que falla rechaza).
  for (const id of PRECEDENCIA_REGLAS) {
    const h = reglasDeEvento[id]?.(c);
    if (h) return { resultado: 'rechazado', rechazo: h };
  }
  // Paso 9: avisos (BR-12, BR-06), también en el orden de la precedencia.
  const avisos = PRECEDENCIA_REGLAS.map((id) => avisosPorId[id]?.(c)).filter(Boolean);
  return { resultado: 'aceptado', avisos };
}

/**
 * Carga el contexto del envío desde PostGIS y evalúa. `lock: true` bloquea la fila del envío
 * (usar dentro de una transacción para serializar eventos concurrentes del mismo envío).
 */
export async function evaluarEvento(db, { envioId, codigo, evento, ahora = new Date(), umbrales, lock = false }) {
  const ctx = await cargarContexto(db, { envio: envioId ? { id: envioId } : { codigo }, evento, ahora, lock });
  if (!ctx) return null; // envío inexistente
  return { ...evaluar({ ...ctx, umbrales }), ctx };
}
