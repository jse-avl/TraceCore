import { EventEmitter } from 'node:events';
import express from 'express';
import cors from 'cors';
import { cargarConfig } from './config.js';
import { manejadorErrores, ApiError } from './errors.js';
import { crearRutasAlertas } from './alertas/routes.js';
import { crearRutasAuth } from './auth/routes.js';
import { autenticar, requerirRol } from './auth/middleware.js';
import { crearRouterInformes } from './informes/router.js';
import { crearRutasClientes } from './clientes/routes.js';
import { crearRutasDashboards } from './dashboards/routes.js';
import { crearRutasEnvios } from './envios/routes.js';
import { crearRutasEventos } from './eventos/routes.js';
import { crearRutasRastreo } from './rastreo/routes.js';
import { crearRutasRutas } from './rutas/routes.js';

/**
 * Crea la app Express. `db` es un pool de `pg` (o compatible). Si no se pasa,
 * solo se exponen las rutas que no la necesitan (/health). `bus` recibe los eventos de dominio
 * (evento.registrado, envio.estado_cambiado, alerta.creada); `reloj` permite fijar la hora en pruebas.
 */
export function createApp({ db, config = cargarConfig(), limitadorLogin, bus = new EventEmitter(), reloj = () => new Date() } = {}) {
  const app = express();
  app.set('trust proxy', 1);
  app.use(cors({ origin: config.corsOrigins }));
  app.use(express.json());

  const salud = (_req, res) => res.json({ status: 'ok', servicio: 'tracecore-api' });
  app.get('/health', salud);

  const api = express.Router();
  api.get('/health', salud);
  if (db) {
    api.use('/auth', crearRutasAuth({ db, config, limitador: limitadorLogin }));
    api.use('/envios', crearRutasEnvios({ db, config }));
    api.use('/envios', crearRutasEventos({ db, config, bus, reloj }));
    api.use('/envios', crearRutasRastreo({ db, config }));
    api.use('/clientes', crearRutasClientes({ db, config }));
    api.use('/dashboards', crearRutasDashboards({ db, config }));
    api.use('/alertas', crearRutasAlertas({ db, config, bus }));
    api.use(crearRutasRutas({ db, config }));
    api.use(crearRouterInformes({ db, autenticar: autenticar(config), exigirRol: requerirRol }));
  }
  app.use('/api/v1', api);

  app.use((_req, _res, next) => next(new ApiError(404, 'NO_ENCONTRADO', 'Recurso no encontrado')));
  app.use(manejadorErrores);
  return app;
}
