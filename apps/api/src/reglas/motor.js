import { rechazos, avisos } from './reglas.js';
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

  // BR-15 va primero: un punto inexistente/inactivo no puede tener duplicados válidos.
  const [br15, ...resto] = rechazos;
  const inactivo = br15(c);
  if (inactivo) return { resultado: 'rechazado', rechazo: inactivo };

  // BR-13: mismo envío + estado + punto en menos de 60 s → idempotente.
  const existente = c.previos.find(
    (p) => p.estado === c.evento.estado && p.punto_control_id === c.evento.punto_control_id &&
      c.ahora - p.recibido_en < c.umbrales.duplicado_s * 1000,
  );
  if (existente) return { resultado: 'duplicado', existente };

  for (const regla of resto) {
    const h = regla(c);
    if (h) return { resultado: 'rechazado', rechazo: h };
  }
  return { resultado: 'aceptado', avisos: avisos.map((r) => r(c)).filter(Boolean) };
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
