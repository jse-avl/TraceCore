import { ApiError, apiFetch } from './apiClient.js';
import { ENVIOS_DEMO, EVENTOS_DEMO, PUNTOS_CONTROL_DEMO, RUTAS_DEMO } from '../data/mockData.js';

/** La API no responde (red caída, proxy sin backend o error 5xx): se usa el respaldo demo. */
function apiNoDisponible(err) {
  if (!(err instanceof ApiError)) return true;
  return err.status >= 500 || (err.status === 404 && !err.codigo);
}

async function conRespaldo(peticion, respaldo) {
  try {
    return { datos: await peticion(), demo: false };
  } catch (err) {
    if (apiNoDisponible(err)) return { datos: respaldo(), demo: true };
    throw err;
  }
}

/** GeoJSON de rastreo equivalente al de GET /envios/{codigo}/rastreo, armado con los datos demo (AC-18). */
export function construirRastreoDemo(codigo) {
  const envio = ENVIOS_DEMO.find((e) => e.codigo === codigo);
  if (!envio) return null;
  const ruta = RUTAS_DEMO.find((r) => r.id === envio.ruta_id);
  const eventos = EVENTOS_DEMO[codigo] ?? [];
  const puntos = (ruta?.puntos ?? []).map((id) => PUNTOS_CONTROL_DEMO.find((p) => p.id === id)).filter(Boolean);
  const punto = (lng, lat) => ({ type: 'Point', coordinates: [lng, lat] });
  const features = [];
  if (puntos.length > 1) {
    features.push({
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: puntos.map((p) => [p.lng, p.lat]) },
      properties: { tipo: 'ruta', nombre: ruta.nombre, internacional: ruta.internacional },
    });
  }
  puntos.forEach((p, i) => {
    features.push({
      type: 'Feature',
      geometry: punto(p.lng, p.lat),
      properties: {
        tipo: 'punto_control', id: p.id, codigo: p.codigo, nombre: p.nombre, orden: i + 1, radio_m: p.radio_m,
        visitado: eventos.some((e) => e.punto_control_id === p.id),
      },
    });
  });
  for (const e of eventos) {
    features.push({
      type: 'Feature',
      geometry: punto(e.ubicacion.lng, e.ubicacion.lat),
      properties: { tipo: 'evento', id: e.id, estado: e.estado, registrado_en: e.registrado_en, punto_control: { nombre: e.punto_control_nombre }, precision_m: e.ubicacion.precision_m },
    });
  }
  const ultimo = eventos.at(-1);
  if (ultimo) {
    features.push({
      type: 'Feature',
      geometry: punto(ultimo.ubicacion.lng, ultimo.ubicacion.lat),
      properties: { tipo: 'posicion_actual', estado: ultimo.estado, registrado_en: ultimo.registrado_en, evento_id: ultimo.id },
    });
  }
  return { type: 'FeatureCollection', properties: { envio: { codigo, estado: envio.estado, eta: envio.eta } }, features };
}

/** GET /envios (el cliente solo recibe los suyos). */
export function listarEnvios() {
  return conRespaldo(() => apiFetch('/envios'), () => ENVIOS_DEMO);
}

/** GET /envios/{codigo}/rastreo */
export function obtenerRastreo(codigo) {
  return conRespaldo(
    () => apiFetch(`/envios/${encodeURIComponent(codigo)}/rastreo`),
    () => {
      const g = construirRastreoDemo(codigo);
      if (!g) throw new ApiError(404, 'NO_ENCONTRADO', 'Envío no encontrado');
      return g;
    },
  );
}

/** GET /envios/{codigo}/historial[?desde=] (AC-17, AC-63). */
export function obtenerHistorial(codigo, desde = null) {
  const query = desde ? `?desde=${encodeURIComponent(desde)}` : '';
  return conRespaldo(
    () => apiFetch(`/envios/${encodeURIComponent(codigo)}/historial${query}`),
    () => (desde ? [] : EVENTOS_DEMO[codigo] ?? []),
  );
}
