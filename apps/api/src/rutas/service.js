import { BR07_MAX_M } from '@tracecore/shared';
import { ApiError } from '../errors.js';
import { conTransaccion } from '../db.js';

/**
 * Crea una ruta validando BR-07: dos puntos de control consecutivos no pueden
 * estar a más de 150 km (distancia esférica con PostGIS). No genera alerta.
 */
export async function crearRuta(db, { nombre, internacional, puntos }) {
  const ids = puntos.map((p) => p.punto_control_id);
  if (new Set(ids).size !== ids.length) throw new ApiError(400, 'PUNTO_REPETIDO', 'Un punto de control no puede repetirse en la ruta');
  return conTransaccion(db, async (c) => {
    // La validación BR-07 y el INSERT comparten transacción: los puntos no pueden cambiar entre ambos.
    const { rows } = await c.query(
    `WITH p AS (
       SELECT t.ord, pc.id, pc.nombre, pc.activo, pc.ubicacion
       FROM unnest($1::uuid[]) WITH ORDINALITY AS t(id, ord)
       JOIN puntos_control pc ON pc.id = t.id
       FOR SHARE OF pc)
     SELECT ord, nombre, activo,
            lag(nombre) OVER (ORDER BY ord) AS nombre_previo,
            ST_DistanceSphere(lag(ubicacion) OVER (ORDER BY ord), ubicacion) AS distancia_m
     FROM p ORDER BY ord`,
    [ids],
    );
    if (rows.length !== ids.length) throw new ApiError(400, 'PUNTO_INEXISTENTE', 'Algún punto de control no existe');
    for (const r of rows) {
    if (r.distancia_m !== null && r.distancia_m > BR07_MAX_M) {
      throw new ApiError(422, 'BR-07', `Distancia de ${(r.distancia_m / 1000).toFixed(1)} km entre «${r.nombre_previo}» y «${r.nombre}» (máx. 150 km)`);
    }
    }
    const { rows: [ruta] } = await c.query(
      `INSERT INTO rutas (nombre, internacional, trayecto)
       SELECT $1, $2, ST_MakeLine(array_agg(pc.ubicacion ORDER BY t.ord))
       FROM unnest($3::uuid[]) WITH ORDINALITY AS t(id, ord) JOIN puntos_control pc ON pc.id = t.id
       RETURNING id, nombre, internacional`,
      [nombre, internacional, ids],
    );
    for (const [i, p] of puntos.entries()) {
      await c.query('INSERT INTO ruta_puntos (ruta_id, orden, punto_control_id, tiempo_estimado_min) VALUES ($1,$2,$3,$4)', [ruta.id, i + 1, p.punto_control_id, p.tiempo_estimado_min]);
    }
    return { ...ruta, puntos: puntos.map((p, i) => ({ orden: i + 1, ...p })) };
  });
}

export async function listarRutas(db) {
  const { rows } = await db.query(
    `SELECT r.id, r.nombre, r.internacional,
            COALESCE(json_agg(json_build_object('orden', rp.orden, 'punto_control_id', pc.id, 'codigo', pc.codigo, 'nombre', pc.nombre,
              'tiempo_estimado_min', rp.tiempo_estimado_min, 'lat', ST_Y(pc.ubicacion), 'lng', ST_X(pc.ubicacion), 'radio_m', pc.radio_m)
              ORDER BY rp.orden) FILTER (WHERE rp.orden IS NOT NULL), '[]') AS puntos
     FROM rutas r LEFT JOIN ruta_puntos rp ON rp.ruta_id = r.id LEFT JOIN puntos_control pc ON pc.id = rp.punto_control_id
     GROUP BY r.id ORDER BY r.nombre`,
  );
  return rows;
}

export async function listarPuntosControl(db) {
  const { rows } = await db.query(
    'SELECT id, codigo, nombre, ST_Y(ubicacion) AS lat, ST_X(ubicacion) AS lng, radio_m, activo FROM puntos_control ORDER BY codigo',
  );
  return rows;
}
