import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncH } from '../errors.js';
import { autenticar, requerirRol } from '../auth/middleware.js';
import { historial, rastreo } from './service.js';

const consultaSchema = z.object({ desde: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'fecha inválida').optional() });

export function crearRutasRastreo({ db, config }) {
  const router = Router();
  router.use(autenticar(config), requerirRol('supervisor', 'cliente'));

  router.get('/:codigo/historial', asyncH(async (req, res) => {
    const q = consultaSchema.safeParse(req.query);
    if (!q.success) throw new ApiError(400, 'FILTROS_INVALIDOS', 'Parámetro desde inválido', { detalle: q.error.issues });
    res.json(await historial(db, req.usuario, req.params.codigo, q.data));
  }));

  router.get('/:codigo/rastreo', asyncH(async (req, res) => res.json(await rastreo(db, req.usuario, req.params.codigo))));
  return router;
}
