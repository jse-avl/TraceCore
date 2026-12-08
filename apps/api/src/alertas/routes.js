import { Router } from 'express';
import { z } from 'zod';
import { tipoAlertaSchema } from '@tracecore/shared';
import { ApiError, asyncH } from '../errors.js';
import { autenticar, requerirRol } from '../auth/middleware.js';
import { listarAlertas, actualizarAlerta } from './service.js';

const filtrosSchema = z.object({
  estado: z.enum(['abierta', 'reconocida', 'resuelta']).optional(),
  tipo: tipoAlertaSchema.optional(),
  envio: z.string().min(1).optional(),
  limite: z.coerce.number().int().min(1).max(500).optional(),
  desplazamiento: z.coerce.number().int().min(0).optional(),
});
const patchSchema = z.object({ estado: z.enum(['reconocida', 'resuelta']) });

export function crearRutasAlertas({ db, config, bus }) {
  const router = Router();
  router.use(autenticar(config), requerirRol('supervisor')); // AC-03, AC-53

  router.get('/', asyncH(async (req, res) => {
    const f = filtrosSchema.safeParse(req.query);
    if (!f.success) throw new ApiError(400, 'FILTROS_INVALIDOS', 'Filtros inválidos', { detalle: f.error.issues });
    res.json(await listarAlertas(db, f.data));
  }));

  router.patch('/:id', asyncH(async (req, res) => {
    const id = z.string().uuid().safeParse(req.params.id);
    const body = patchSchema.safeParse(req.body);
    if (!id.success) throw new ApiError(404, 'NO_ENCONTRADO', 'Alerta no encontrada');
    if (!body.success) throw new ApiError(400, 'CUERPO_INVALIDO', 'estado debe ser reconocida o resuelta', { detalle: body.error.issues });
    res.json((await actualizarAlerta(db, id.data, body.data.estado, bus)).alerta);
  }));
  return router;
}
