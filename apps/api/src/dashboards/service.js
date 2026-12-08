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
 * llegadas desde otro punto con estimado > 0. `desde`/`hasta` (opcionales) acotan por la hora de llegada.
 */
export async function demoras(db, { desde = null, hasta = null } = {}) {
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
       AND ($1::timestamptz IS NULL OR ev.registrado_en >= $1::timestamptz)
       AND ($2::timestamptz IS NULL OR ev.registrado_en <= $2::timestamptz)
     GROUP BY pc.id ORDER BY demora_min_promedio DESC, pc.codigo`,
    [desde, hasta],
  );
  return rows;
}

/**
 * Entregas por día de los últimos `dias` días (zona America/Panama), a tiempo vs tarde según la ETA
 * (AC-73). Incluye los días sin entregas con ceros. Las entregas sin ETA no cuentan (igual que el resumen).
 */
export async function entregasPorDia(db, dias = 14) {
  const { rows } = await db.query(
    `WITH dia AS (
       SELECT d::date AS fecha
       FROM generate_series((now() AT TIME ZONE 'America/Panama')::date - ($1::int - 1), (now() AT TIME ZONE 'America/Panama')::date, interval '1 day') d
     ), entrega AS (
       SELECT (ent.entregado_en AT TIME ZONE 'America/Panama')::date AS fecha, ent.entregado_en <= en.eta AS a_tiempo
       FROM envios en
       JOIN LATERAL (SELECT min(e.registrado_en) AS entregado_en FROM eventos e WHERE e.envio_id = en.id AND e.estado = 'ENTREGADO') ent ON ent.entregado_en IS NOT NULL
       WHERE en.estado = 'ENTREGADO' AND en.eta IS NOT NULL
     )
     SELECT to_char(dia.fecha, 'YYYY-MM-DD') AS fecha,
            (count(*) FILTER (WHERE entrega.a_tiempo))::int AS a_tiempo,
            (count(*) FILTER (WHERE NOT entrega.a_tiempo))::int AS tarde
     FROM dia LEFT JOIN entrega ON entrega.fecha = dia.fecha
     GROUP BY dia.fecha ORDER BY dia.fecha`,
    [dias],
  );
  return rows;
}
