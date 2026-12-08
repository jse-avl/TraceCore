import { ApiError } from '../errors.js';

const COLUMNAS = `a.id, a.envio_id, e.codigo AS envio_codigo, a.evento_id, a.tipo, a.severidad, a.regla, a.mensaje,
  a.estado, a.creada_en, a.resuelta_en`;

/** Lista alertas (más recientes primero) con filtros por estado, tipo y código de envío (AC-48). */
export async function listarAlertas(db, { estado, tipo, envio, limite = 100, desplazamiento = 0 }) {
  const where = [];
  const params = [];
  const add = (sql, v) => { params.push(v); where.push(sql.replace('?', `$${params.length}`)); };
  if (estado) add('a.estado = ?', estado);
  if (tipo) add('a.tipo = ?', tipo);
  if (envio) add('e.codigo = ?', envio);
  const { rows } = await db.query(
    `SELECT ${COLUMNAS} FROM alertas a JOIN envios e ON e.id = a.envio_id
     ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
     ORDER BY a.creada_en DESC, a.id LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limite, desplazamiento],
  );
  return rows;
}

const ORDEN = { abierta: 0, reconocida: 1, resuelta: 2 };

/**
 * Reconoce o resuelve una alerta. Solo avanza (abierta → reconocida → resuelta); repetir el estado
 * actual es idempotente y no emite. Devuelve `{ alerta, cambio }`; tras el COMMIT emite `alerta.actualizada`.
 */
export async function actualizarAlerta(db, id, estado, bus) {
  const { rows: [actual] } = await db.query(`SELECT ${COLUMNAS} FROM alertas a JOIN envios e ON e.id = a.envio_id WHERE a.id = $1`, [id]);
  if (!actual) throw new ApiError(404, 'NO_ENCONTRADO', 'Alerta no encontrada');
  if (ORDEN[estado] < ORDEN[actual.estado]) {
    throw new ApiError(409, 'TRANSICION_INVALIDA', `La alerta ya está ${actual.estado}; no puede volver a ${estado}`);
  }
  if (estado === actual.estado) return { alerta: actual, cambio: false };
  // UPDATE condicional: solo avanza si el estado sigue siendo el leído (evita la carrera entre dos PATCH simultáneos).
  const { rows: [alerta] } = await db.query(
    `UPDATE alertas a SET estado = $2::estado_alerta, resuelta_en = CASE WHEN $2::estado_alerta = 'resuelta' THEN now() ELSE a.resuelta_en END
     FROM envios e WHERE a.id = $1 AND e.id = a.envio_id AND a.estado = $3::estado_alerta RETURNING ${COLUMNAS}`,
    [id, estado, actual.estado],
  );
  if (!alerta) return actualizarAlerta(db, id, estado, bus); // otro PATCH ganó la carrera: reevaluar con el estado nuevo
  bus?.emit('alerta.actualizada', { alerta });
  return { alerta, cambio: true };
}
