import { Router } from 'express';
import { rutaNuevaSchema } from '@tracecore/shared';
import { ApiError, asyncH } from '../errors.js';
import { autenticar, requerirRol } from '../auth/middleware.js';
import { crearRuta, listarRutas, listarPuntosControl } from './service.js';

export function crearRutasRutas({ db, config }) {
  const router = Router();
  router.use(autenticar(config));

  router.get('/rutas', asyncH(async (_req, res) => res.json(await listarRutas(db))));
  router.get('/puntos-control', asyncH(async (_req, res) => res.json(await listarPuntosControl(db))));

  router.post('/rutas', requerirRol('supervisor'), asyncH(async (req, res) => {
    const parsed = rutaNuevaSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, 'CUERPO_INVALIDO', 'Cuerpo inválido', { detalle: parsed.error.issues });
    res.status(201).json(await crearRuta(db, parsed.data));
  }));
  return router;
}
