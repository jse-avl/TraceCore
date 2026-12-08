import { Router } from 'express';
import { eventoNuevoSchema } from '@tracecore/shared';
import { ApiError, asyncH } from '../errors.js';
import { autenticar, requerirRol } from '../auth/middleware.js';
import { registrarEvento } from './service.js';

export function crearRutasEventos({ db, config, bus, reloj }) {
  const router = Router();

  // BR-15: solo operador y supervisor registran eventos (el rol se valida antes que el cuerpo).
  router.post('/:codigo/eventos', autenticar(config), requerirRol('operador', 'supervisor'), asyncH(async (req, res) => {
    const parsed = eventoNuevoSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(400, 'CUERPO_INVALIDO', 'El cuerpo no cumple el esquema', {
        detalle: parsed.error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })),
      });
    }
    const r = await registrarEvento(db, { codigo: req.params.codigo, usuario: req.usuario, cuerpo: parsed.data, ahora: reloj(), bus });
    if (r.estado === 'rechazado') {
      // 422 por defecto; BR-15 → 403 (punto inactivo) y punto inexistente → 404 (precedencia en business-rules.md).
      throw new ApiError(r.rechazo.http ?? 422, r.rechazo.regla, r.rechazo.mensaje, { alerta_id: r.alerta?.id });
    }
    res.status(r.estado === 'creado' ? 201 : 200).json({ evento: r.evento, avisos: r.avisos, ...(r.estado === 'duplicado' ? { duplicado: true } : {}) });
  }));
  return router;
}
