/**
 * Reúne los datos que necesitan las reglas en UNA sola consulta (menos viajes a la BD, RNF-07).
 * Todas las distancias se calculan en PostGIS: `ST_DistanceSphere` para punto-punto y
 * `ST_Distance` sobre `geography` para punto-línea.
 *
 * `envio` es `{ id }` o `{ codigo }`; `lock: true` bloquea la fila del envío (dentro de una
 * transacción, para serializar eventos concurrentes del mismo envío).
 */
export async function cargarContexto(db, { envio: ref, evento, ahora, lock = false }) {
  const columna = ref.id ? 'id' : 'codigo';
  const { lat, lng } = evento.ubicacion;
  // El bloqueo va en una sentencia aparte: en READ COMMITTED el snapshot de una sentencia se toma
  // antes de esperar el bloqueo, y el contexto debe ver los eventos que confirmó el otro proceso.
  if (lock) await db.query(`SELECT 1 FROM envios WHERE ${columna} = $1 FOR UPDATE`, [ref.id ?? ref.codigo]);
  const { rows: [r] } = await db.query(
    `WITH e AS (
       SELECT e.id, e.codigo, e.estado, e.eta, e.ruta_id, r.internacional, r.trayecto
       FROM envios e JOIN rutas r ON r.id = e.ruta_id WHERE e.${columna} = $1
     ), g AS (SELECT ST_SetSRID(ST_MakePoint($3, $2), 4326) AS p),
     pc AS (SELECT id, activo, radio_m, ubicacion FROM puntos_control WHERE id = $4),
     prev AS (
       SELECT ev.id, ev.estado, ev.punto_control_id, ev.registrado_en, ev.recibido_en, ev.ubicacion
       FROM eventos ev WHERE ev.envio_id = (SELECT id FROM e) ORDER BY ev.registrado_en, ev.recibido_en, ev.id
     ), ult AS (SELECT * FROM prev ORDER BY registrado_en DESC, recibido_en DESC, id DESC LIMIT 1)
     SELECT
       (SELECT row_to_json(e) FROM (SELECT id, codigo, estado, eta, ruta_id, internacional FROM e) e) AS envio,
       (SELECT COALESCE(json_agg(row_to_json(rp) ORDER BY rp.orden), '[]') FROM
          (SELECT punto_control_id, orden, tiempo_estimado_min FROM ruta_puntos WHERE ruta_id = (SELECT ruta_id FROM e)) rp) AS puntos,
       (SELECT row_to_json(x) FROM (SELECT id, activo, radio_m FROM pc) x) AS punto,
       (SELECT COALESCE(json_agg(row_to_json(p) ORDER BY p.registrado_en, p.recibido_en, p.id), '[]') FROM
          (SELECT id, estado, punto_control_id, registrado_en, recibido_en FROM prev) p) AS previos,
       (SELECT ST_DistanceSphere(g.p, pc.ubicacion) FROM g, pc) AS gps_a_punto_m,
       (SELECT ST_Distance(e.trayecto::geography, g.p::geography) FROM e, g WHERE e.trayecto IS NOT NULL) AS gps_a_trayecto_m,
       (SELECT ST_DistanceSphere(ult.ubicacion, g.p) FROM ult, g) AS gps_a_previo_m,
       (SELECT ST_DistanceSphere(pp.ubicacion, pc.ubicacion) FROM ult JOIN puntos_control pp ON pp.id = ult.punto_control_id, pc) AS punto_previo_a_punto_m`,
    [ref.id ?? ref.codigo, lat, lng, evento.punto_control_id],
  );
  if (!r.envio) return null;
  const fecha = (v) => (v ? new Date(v) : v);
  return {
    ahora,
    envio: { ...r.envio, eta: fecha(r.envio.eta) },
    ruta: { id: r.envio.ruta_id, internacional: r.envio.internacional, puntos: r.puntos },
    punto: r.punto,
    evento: { ...evento, precision_m: evento.ubicacion.precision_m ?? null },
    previos: r.previos.map((p) => ({ ...p, registrado_en: fecha(p.registrado_en), recibido_en: fecha(p.recibido_en) })),
    geo: {
      gps_a_punto_m: r.gps_a_punto_m, gps_a_trayecto_m: r.gps_a_trayecto_m,
      gps_a_previo_m: r.gps_a_previo_m, punto_previo_a_punto_m: r.punto_previo_a_punto_m,
    },
  };
}
