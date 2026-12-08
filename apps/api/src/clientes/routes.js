import { Router } from 'express';
import { asyncH } from '../errors.js';
import { autenticar, requerirRol } from '../auth/middleware.js';

/** GET /clientes (supervisor): clientes activos para elegirlos por nombre en envíos e informes (AC-72). */
export function crearRutasClientes({ db, config }) {
  const router = Router();
  router.get('/', autenticar(config), requerirRol('supervisor'), asyncH(async (_req, res) => {
    const { rows } = await db.query("SELECT id, nombre, email FROM usuarios WHERE rol = 'cliente' AND activo ORDER BY nombre, email");
    res.json(rows);
  }));
  return router;
}
