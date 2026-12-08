/** Error de la API con el formato `{ error: { codigo, mensaje } }` (api.md). */
export class ApiError extends Error {
  constructor(status, codigo, mensaje, extra = {}) {
    super(mensaje);
    this.status = status;
    this.codigo = codigo;
    this.extra = extra;
  }
}

// eslint-disable-next-line no-unused-vars
export function manejadorErrores(err, _req, res, _next) {
  if (err instanceof ApiError) {
    if (err.extra.retryAfter) res.set('Retry-After', String(err.extra.retryAfter));
    return res.status(err.status).json({ error: { codigo: err.codigo, mensaje: err.message, ...(err.extra.detalle ? { detalle: err.extra.detalle } : {}), ...(err.extra.alerta_id ? { alerta_id: err.extra.alerta_id } : {}) } });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { codigo: 'CUERPO_INVALIDO', mensaje: 'JSON mal formado' } });
  }
  console.error(err);
  return res.status(500).json({ error: { codigo: 'ERROR_INTERNO', mensaje: 'Error interno del servidor' } });
}

/** Envuelve un handler async para que sus errores lleguen al manejador. */
export const asyncH = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
