import { Router } from 'express';
import { entregasPorDiaQuerySchema } from '@tracecore/shared';
import { ApiError, asyncH } from '../errors.js';
import { autenticar, requerirRol } from '../auth/middleware.js';
import { resumen, demoras, entregasPorDia } from './service.js';

export function crearRutasDashboards({ db, config }) {
  const router = Router();
  router.use(autenticar(config), requerirRol('supervisor')); // AC-53
  router.get('/resumen', asyncH(async (_req, res) => res.json(await resumen(db))));
  router.get('/demoras', asyncH(async (_req, res) => res.json(await demoras(db))));
  router.get('/entregas-por-dia', asyncH(async (req, res) => {
    const q = entregasPorDiaQuerySchema.safeParse(req.query);
    if (!q.success) throw new ApiError(400, 'FILTROS_INVALIDOS', 'dias debe ser un entero entre 1 y 90', { detalle: q.error.issues });
    res.json(await entregasPorDia(db, q.data.dias));
  }));
  return router;
}
