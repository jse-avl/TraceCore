import express from 'express';
import cors from 'cors';
import { cargarConfig } from './config.js';
import { manejadorErrores, ApiError } from './errors.js';
import { crearRutasAuth } from './auth/routes.js';
import { autenticar, requerirRol } from './auth/middleware.js';
import { crearRouterInformes } from './informes/router.js';

/**
 * Crea la app Express. `db` es un pool de `pg` (o compatible). Si no se pasa,
 * solo se exponen las rutas que no la necesitan (/health).
 */
export function createApp({ db, config = cargarConfig(), limitadorLogin } = {}) {
  const app = express();
  app.set('trust proxy', 1);
  app.use(cors());
  app.use(express.json());

  const salud = (_req, res) => res.json({ status: 'ok', servicio: 'tracecore-api' });
  app.get('/health', salud);

  const api = express.Router();
  api.get('/health', salud);
  if (db) {
    api.use('/auth', crearRutasAuth({ db, config, limitador: limitadorLogin }));
    api.use(crearRouterInformes({ db, autenticar: autenticar(config), exigirRol: requerirRol }));
  }
  app.use('/api/v1', api);

  app.use((_req, _res, next) => next(new ApiError(404, 'NO_ENCONTRADO', 'Recurso no encontrado')));
  app.use(manejadorErrores);
  return app;
}
