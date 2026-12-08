import { Router } from 'express';
import { filtrosSchema, construirInforme } from './datos.js';
import { generarPdf } from './pdf.js';
import { generarExcel } from './excel.js';

export const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * GET /informes (supervisor). `autenticar` y `exigirRol` son obligatorios y vienen del módulo de auth.
 */
export function crearRouterInformes({ db, autenticar, exigirRol }) {
  // Falla cerrado: sin autenticación y control de rol el router no se crea.
  if (typeof autenticar !== 'function' || typeof exigirRol !== 'function') {
    throw new Error('crearRouterInformes requiere autenticar y exigirRol');
  }
  const router = Router();
  router.get('/informes', autenticar, exigirRol('supervisor'), async (req, res, next) => {
    const parsed = filtrosSchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({ error: { codigo: 'VALIDACION', mensaje: parsed.error.issues.map((i) => i.message).join('; ') } });
    }
    try {
      const { formato, ...filtros } = parsed.data;
      const informe = await construirInforme(db, filtros);
      if (formato === 'pdf') {
        res.type('application/pdf').set('Content-Disposition', 'attachment; filename="informe.pdf"');
        return res.send(await generarPdf(informe));
      }
      if (formato === 'xlsx') {
        res.type(TIPO_XLSX).set('Content-Disposition', 'attachment; filename="informe.xlsx"');
        return res.send(await generarExcel(informe));
      }
      res.json(informe);
    } catch (err) {
      next(err);
    }
  });
  return router;
}
