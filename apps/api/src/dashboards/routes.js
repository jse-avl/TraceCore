import { Router } from 'express';
import { asyncH } from '../errors.js';
import { autenticar, requerirRol } from '../auth/middleware.js';
import { resumen, demoras } from './service.js';

export function crearRutasDashboards({ db, config }) {
  const router = Router();
  router.use(autenticar(config), requerirRol('supervisor')); // AC-53
  router.get('/resumen', asyncH(async (_req, res) => res.json(await resumen(db))));
  router.get('/demoras', asyncH(async (_req, res) => res.json(await demoras(db))));
  return router;
}
