import { obtenerEnvio } from '../envios/service.js';
import { EVENTO_COLUMNAS, aEvento } from '../eventos/mapeo.js';

/**
 * Línea de tiempo de eventos aceptados en orden cronológico (AC-17).
 * `desde` (ISO) devuelve solo los recibidos después de ese instante: el cliente que se reconecta
 * lo usa con el `recibido_en` del último evento que vio (AC-63) y descarta duplicados por `id`.
 * Se compara a precisión de milisegundos, que es la que viaja en el JSON (JavaScript no conserva microsegundos).
 */
export async function historial(db, usuario, codigo, { desde } = {}) {
  const envio = await obtenerEnvio(db, usuario, codigo);
  const { rows } = await db.query(
    `SELECT ${EVENTO_COLUMNAS}, pc.codigo AS punto_codigo, pc.nombre AS punto_nombre
     FROM eventos e JOIN puntos_control pc ON pc.id = e.punto_control_id
     WHERE e.envio_id = $1 ${desde ? "AND date_trunc('milliseconds', e.recibido_en) > $2::timestamptz" : ''}
     ORDER BY e.registrado_en, e.recibido_en, e.id`,
    desde ? [envio.id, desde] : [envio.id],
  );
  return rows.map(aEvento);
}

/** FeatureCollection GeoJSON: ruta, puntos de control, eventos y posición actual (AC-18). */
export async function rastreo(db, usuario, codigo) {
  const envio = await obtenerEnvio(db, usuario, codigo);
  const { rows: [ruta] } = await db.query(
    'SELECT id, nombre, internacional, ST_AsGeoJSON(trayecto)::json AS trayecto FROM rutas WHERE id = $1', [envio.ruta_id]);
  const { rows: puntos } = await db.query(
    `SELECT rp.orden, rp.tiempo_estimado_min, pc.id, pc.codigo, pc.nombre, pc.radio_m, ST_AsGeoJSON(pc.ubicacion)::json AS geom,
            EXISTS (SELECT 1 FROM eventos e WHERE e.envio_id = $1 AND e.punto_control_id = pc.id) AS visitado
     FROM ruta_puntos rp JOIN puntos_control pc ON pc.id = rp.punto_control_id WHERE rp.ruta_id = $2 ORDER BY rp.orden`,
    [envio.id, envio.ruta_id]);
  const { rows: eventos } = await db.query(
    `SELECT ${EVENTO_COLUMNAS}, pc.codigo AS punto_codigo, pc.nombre AS punto_nombre
     FROM eventos e JOIN puntos_control pc ON pc.id = e.punto_control_id WHERE e.envio_id = $1
     ORDER BY e.registrado_en, e.recibido_en, e.id`,
    [envio.id]);

  const punto = (lng, lat) => ({ type: 'Point', coordinates: [lng, lat] });
  const features = [];
  if (ruta.trayecto) features.push({ type: 'Feature', geometry: ruta.trayecto, properties: { tipo: 'ruta', nombre: ruta.nombre, internacional: ruta.internacional } });
  for (const p of puntos) {
    features.push({ type: 'Feature', geometry: p.geom, properties: { tipo: 'punto_control', id: p.id, codigo: p.codigo, nombre: p.nombre, orden: p.orden, radio_m: p.radio_m, tiempo_estimado_min: p.tiempo_estimado_min, visitado: p.visitado } });
  }
  for (const r of eventos) {
    const e = aEvento(r);
    features.push({
      type: 'Feature', geometry: punto(r.lng, r.lat),
      properties: { tipo: 'evento', id: e.id, estado: e.estado, registrado_en: e.registrado_en, punto_control: e.punto_control, precision_m: r.precision_m },
    });
  }
  const ultimo = eventos.at(-1);
  if (ultimo) {
    features.push({
      type: 'Feature', geometry: punto(ultimo.lng, ultimo.lat),
      properties: { tipo: 'posicion_actual', estado: ultimo.estado, registrado_en: ultimo.registrado_en, evento_id: ultimo.id },
    });
  }
  return {
    type: 'FeatureCollection',
    properties: { envio: { codigo: envio.codigo, estado: envio.estado, eta: envio.eta } },
    features,
  };
}
