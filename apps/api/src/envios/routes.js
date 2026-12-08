import { Router } from 'express';
import { z } from 'zod';
import { envioNuevoSchema, estadoSchema } from '@tracecore/shared';
import { ApiError, asyncH } from '../errors.js';
import { autenticar, requerirRol } from '../auth/middleware.js';
import { crearEnvio, listarEnvios, obtenerEnvio } from './service.js';

const fecha = z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'fecha inválida');
const filtrosSchema = z.object({
  estado: estadoSchema.optional(),
  ruta: z.string().uuid().optional(),
  desde: fecha.optional(),
  hasta: fecha.optional(),
  limite: z.coerce.number().int().min(1).max(500).optional(),
  desplazamiento: z.coerce.number().int().min(0).optional(),
});

export function crearRutasEnvios({ db, config }) {
  const router = Router();
  router.use(autenticar(config));

  router.get('/', requerirRol('supervisor', 'cliente'), asyncH(async (req, res) => {
    const f = filtrosSchema.safeParse(req.query);
    if (!f.success) throw new ApiError(400, 'FILTROS_INVALIDOS', 'Filtros inválidos', { detalle: f.error.issues });
    res.json(await listarEnvios(db, req.usuario, f.data));
  }));

  router.post('/', requerirRol('supervisor'), asyncH(async (req, res) => {
    const parsed = envioNuevoSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, 'CUERPO_INVALIDO', 'Cuerpo inválido', { detalle: parsed.error.issues });
    res.status(201).json(await crearEnvio(db, parsed.data));
  }));

  router.get('/:codigo', asyncH(async (req, res) => res.json(await obtenerEnvio(db, req.usuario, req.params.codigo))));
  return router;
}
