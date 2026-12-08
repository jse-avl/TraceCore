/**
 * Reúne los datos que necesitan las reglas. Todas las distancias se calculan en PostGIS:
 * `ST_DistanceSphere` para punto-punto y `ST_Distance` sobre `geography` para punto-línea.
 */
export async function cargarContexto(db, { envioId, evento, ahora, lock = false }) {
  const { rows: [envio] } = await db.query(
    `SELECT e.id, e.codigo, e.estado, e.eta, e.ruta_id, r.internacional
     FROM envios e JOIN rutas r ON r.id = e.ruta_id WHERE e.id = $1 ${lock ? 'FOR UPDATE OF e' : ''}`,
    [envioId],
  );
  const [{ rows: puntos }, { rows: [punto] }, { rows: previos }] = await Promise.all([
    db.query('SELECT punto_control_id, orden, tiempo_estimado_min FROM ruta_puntos WHERE ruta_id = $1 ORDER BY orden', [envio.ruta_id]),
    db.query('SELECT id, activo, radio_m FROM puntos_control WHERE id = $1', [evento.punto_control_id]),
    db.query('SELECT id, estado, punto_control_id, registrado_en, recibido_en FROM eventos WHERE envio_id = $1 ORDER BY registrado_en, recibido_en', [envioId]),
  ]);
  const { lat, lng } = evento.ubicacion;
  const ultimoId = previos.at(-1)?.id ?? null;
  const { rows: [geo] } = await db.query(
    `WITH g AS (SELECT ST_SetSRID(ST_MakePoint($2, $1), 4326) AS p)
     SELECT
       (SELECT ST_DistanceSphere(g.p, pc.ubicacion) FROM puntos_control pc WHERE pc.id = $3) AS gps_a_punto_m,
       (SELECT ST_Distance(r.trayecto::geography, g.p::geography) FROM rutas r WHERE r.id = $4 AND r.trayecto IS NOT NULL) AS gps_a_trayecto_m,
       (SELECT ST_DistanceSphere(ev.ubicacion, g.p) FROM eventos ev WHERE ev.id = $5) AS gps_a_previo_m,
       (SELECT ST_DistanceSphere(pp.ubicacion, pc.ubicacion)
          FROM eventos ev JOIN puntos_control pp ON pp.id = ev.punto_control_id, puntos_control pc
          WHERE ev.id = $5 AND pc.id = $3) AS punto_previo_a_punto_m
     FROM g`,
    [lat, lng, evento.punto_control_id, envio.ruta_id, ultimoId],
  );
  return {
    ahora,
    envio: { id: envio.id, codigo: envio.codigo, estado: envio.estado, eta: envio.eta },
    ruta: { id: envio.ruta_id, internacional: envio.internacional, puntos },
    punto: punto ?? null,
    evento: { ...evento, precision_m: evento.ubicacion.precision_m ?? null },
    previos,
    geo,
  };
}
