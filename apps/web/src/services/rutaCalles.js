import L from 'leaflet';

export const OSRM_URL = 'https://router.project-osrm.org/route/v1';
export const TIMEOUT_MS = 4000;

/** Crea el enrutador de Leaflet Routing Machine (carga perezosa; LRM exige `L` global). */
async function crearRouterLrm(timeout) {
  globalThis.L = globalThis.L ?? L;
  await import('leaflet-routing-machine');
  return globalThis.L.Routing.osrmv1({ serviceUrl: OSRM_URL, profile: 'driving', timeout });
}

/**
 * Pide a OSRM la ruta por calles entre puntos consecutivos reales ([lat, lng]).
 * Devuelve la lista de [lat, lng] de la ruta, o `null` si no aplica o falla
 * (error, respuesta vacía o más de `timeout` ms): el llamador cae a la línea recta.
 */
export async function obtenerRutaCalles(puntos, { timeout = TIMEOUT_MS, crearRouter = crearRouterLrm } = {}) {
  if (!Array.isArray(puntos) || puntos.length < 2) return null;
  let temporizador;
  try {
    const consulta = (async () => {
      const router = await crearRouter(timeout);
      const waypoints = puntos.map(([lat, lng]) => ({ latLng: L.latLng(lat, lng) }));
      return new Promise((resolver, rechazar) => {
        router.route(waypoints, (err, rutas) => (err ? rechazar(err) : resolver(rutas)));
      });
    })();
    const limite = new Promise((_, rechazar) => {
      temporizador = setTimeout(() => rechazar(new Error('timeout')), timeout);
    });
    const rutas = await Promise.race([consulta, limite]);
    const coords = rutas?.[0]?.coordinates;
    if (!coords || coords.length < 2) return null;
    return coords.map((c) => [c.lat, c.lng]);
  } catch (e) {
    return null;
  } finally {
    clearTimeout(temporizador);
  }
}
