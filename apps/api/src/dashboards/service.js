/** Indicadores generales (AC-31). `entregas_a_tiempo_pct` es null si aún no hay entregas con ETA. */
export async function resumen(db) {
  const { rows: [r] } = await db.query(
    `SELECT
       (SELECT count(*)::int FROM envios WHERE estado <> 'ENTREGADO') AS envios_activos,
       (SELECT count(*)::int FROM alertas WHERE estado = 'abierta') AS alertas_abiertas,
       (SELECT round(100.0 * count(*) FILTER (WHERE ent.entregado_en <= en.eta) / NULLIF(count(*), 0), 1)
          FROM envios en
          JOIN LATERAL (SELECT min(e.registrado_en) AS entregado_en FROM eventos e WHERE e.envio_id = en.id AND e.estado = 'ENTREGADO') ent ON ent.entregado_en IS NOT NULL
          WHERE en.estado = 'ENTREGADO' AND en.eta IS NOT NULL)::float AS entregas_a_tiempo_pct`,
  );
  return r;
}

/**
 * Demora promedio por punto de control, de mayor a menor (AC-32). Misma definición que BR-06:
 * demora de una llegada = max(0, tiempo real del tramo − tiempo estimado de la ruta), solo para
 * llegadas desde otro punto con estimado > 0.
 */
export async function demoras(db) {
  const { rows } = await db.query(
    `WITH ev AS (
       SELECT e.punto_control_id, e.registrado_en, en.ruta_id,
              lag(e.registrado_en) OVER w AS previo_en, lag(e.punto_control_id) OVER w AS previo_punto
       FROM eventos e JOIN envios en ON en.id = e.envio_id
       WINDOW w AS (PARTITION BY e.envio_id ORDER BY e.registrado_en, e.recibido_en, e.id))
     SELECT pc.nombre AS punto_control, pc.codigo,
            round(avg(GREATEST(0, EXTRACT(EPOCH FROM (ev.registrado_en - ev.previo_en)) / 60 - rp.tiempo_estimado_min))::numeric, 1)::float AS demora_min_promedio,
            count(*)::int AS llegadas
     FROM ev
     JOIN ruta_puntos rp ON rp.ruta_id = ev.ruta_id AND rp.punto_control_id = ev.punto_control_id
     JOIN puntos_control pc ON pc.id = ev.punto_control_id
     WHERE ev.previo_en IS NOT NULL AND ev.previo_punto <> ev.punto_control_id AND rp.tiempo_estimado_min > 0
     GROUP BY pc.id ORDER BY demora_min_promedio DESC, pc.codigo`,
  );
  return rows;
}
