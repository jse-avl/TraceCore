import { conTransaccion } from '../db.js';
import { ApiError } from '../errors.js';

const COLUMNAS = 'e.id, e.codigo, e.estado, e.ruta_id, e.cliente_id, e.eta, e.creado_en';

/** Crea un envío con código único `TC-0001…` (contenido del QR) y estado CREADO (AC-04). */
export async function crearEnvio(db, { cliente_id, ruta_id, eta }) {
  return conTransaccion(db, async (c) => {
    const { rows: [cli] } = await c.query("SELECT 1 FROM usuarios WHERE id = $1 AND rol = 'cliente' AND activo", [cliente_id]);
    if (!cli) throw new ApiError(400, 'CLIENTE_INVALIDO', 'cliente_id no corresponde a un cliente activo');
    const { rows: [ruta] } = await c.query('SELECT 1 FROM rutas WHERE id = $1', [ruta_id]);
    if (!ruta) throw new ApiError(400, 'RUTA_INVALIDA', 'ruta_id no existe');
    // El bloqueo consultivo serializa la generación del correlativo entre transacciones concurrentes.
    await c.query("SELECT pg_advisory_xact_lock(hashtext('envios.codigo'))");
    const { rows: [{ siguiente }] } = await c.query(
      "SELECT COALESCE(MAX(substring(codigo from '^TC-([0-9]+)$')::int), 0) + 1 AS siguiente FROM envios",
    );
    const codigo = `TC-${String(siguiente).padStart(4, '0')}`;
    const { rows: [envio] } = await c.query(
      `INSERT INTO envios (codigo, cliente_id, ruta_id, eta) VALUES ($1,$2,$3,$4)
       RETURNING id, codigo, estado, ruta_id, cliente_id, eta, creado_en`,
      [codigo, cliente_id, ruta_id, eta ?? null],
    );
    return envio;
  });
}

/** Lista envíos; el cliente solo ve los suyos (AC-05); filtros por estado, ruta y fechas (AC-06); paginado (RNF-07). */
export async function listarEnvios(db, usuario, { estado, ruta, desde, hasta, limite = 100, desplazamiento = 0 }) {
  const where = [];
  const params = [];
  const add = (sql, v) => { params.push(v); where.push(sql.replace('?', `$${params.length}`)); };
  if (usuario.rol === 'cliente') add('e.cliente_id = ?', usuario.id);
  if (estado) add('e.estado = ?', estado);
  if (ruta) add('e.ruta_id = ?', ruta);
  if (desde) add('e.creado_en >= ?', desde);
  if (hasta) add('e.creado_en <= ?', hasta);
  const { rows } = await db.query(
    `SELECT ${COLUMNAS} FROM envios e ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY e.creado_en DESC, e.codigo DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limite, desplazamiento],
  );
  return rows;
}

/** Devuelve el envío o lanza 404; un cliente ajeno recibe 404 para no revelar su existencia. */
export async function obtenerEnvio(db, usuario, codigo) {
  const { rows: [envio] } = await db.query(`SELECT ${COLUMNAS} FROM envios e WHERE e.codigo = $1`, [codigo]);
  if (!envio || (usuario.rol === 'cliente' && envio.cliente_id !== usuario.id)) {
    throw new ApiError(404, 'NO_ENCONTRADO', 'Envío no encontrado');
  }
  return envio;
}
