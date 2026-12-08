import { z } from 'zod';

export const filtrosSchema = z
  .object({
    desde: z.string().date().optional(),
    hasta: z.string().date().optional(),
    ruta: z.string().uuid().optional(),
    cliente: z.string().uuid().optional(),
    formato: z.enum(['json', 'pdf', 'xlsx']).default('json'),
  })
  .refine((f) => !f.desde || !f.hasta || f.desde <= f.hasta, { message: 'desde debe ser anterior o igual a hasta' });

// Los filtros son opcionales: un parámetro nulo no filtra (AC-38).
const SQL_ENVIOS = `
  SELECT e.codigo, u.nombre AS cliente, r.nombre AS ruta, e.estado, e.eta, e.creado_en,
         (SELECT count(*)::int FROM alertas a WHERE a.envio_id = e.id) AS alertas
    FROM envios e
    JOIN usuarios u ON u.id = e.cliente_id
    JOIN rutas r ON r.id = e.ruta_id
   WHERE ($1::date IS NULL OR e.creado_en >= $1::date)
     AND ($2::date IS NULL OR e.creado_en < $2::date + 1)
     AND ($3::uuid IS NULL OR e.ruta_id = $3::uuid)
     AND ($4::uuid IS NULL OR e.cliente_id = $4::uuid)
   ORDER BY e.creado_en, e.codigo`;

/** Construye el informe: filtros aplicados, resumen y filas. */
export async function construirInforme(db, filtros) {
  const { rows } = await db.query(SQL_ENVIOS, [
    filtros.desde ?? null, filtros.hasta ?? null, filtros.ruta ?? null, filtros.cliente ?? null,
  ]);
  const porEstado = {};
  for (const f of rows) porEstado[f.estado] = (porEstado[f.estado] ?? 0) + 1;
  return {
    filtros: { desde: filtros.desde ?? null, hasta: filtros.hasta ?? null, ruta: filtros.ruta ?? null, cliente: filtros.cliente ?? null },
    generado_en: new Date().toISOString(),
    resumen: {
      total_envios: rows.length,
      entregados: porEstado.ENTREGADO ?? 0,
      total_alertas: rows.reduce((s, f) => s + f.alertas, 0),
      por_estado: porEstado,
    },
    envios: rows,
  };
}
