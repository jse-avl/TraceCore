/** Columnas y mapeo de un evento (el historial y el rastreo reutilizan esto). */
export const EVENTO_COLUMNAS = `e.id, e.estado, e.punto_control_id, ST_Y(e.ubicacion) AS lat, ST_X(e.ubicacion) AS lng,
  e.precision_m, e.registrado_en, e.recibido_en, e.notas, e.operador_id`;

export function aEvento(r) {
  return {
    id: r.id,
    estado: r.estado,
    punto_control_id: r.punto_control_id,
    ubicacion: { lat: r.lat, lng: r.lng, ...(r.precision_m != null ? { precision_m: r.precision_m } : {}) },
    registrado_en: r.registrado_en,
    recibido_en: r.recibido_en,
    notas: r.notas,
    ...(r.punto_codigo ? { punto_control: { codigo: r.punto_codigo, nombre: r.punto_nombre } } : {}),
  };
}
