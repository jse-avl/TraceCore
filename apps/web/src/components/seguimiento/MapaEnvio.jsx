import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { obtenerRutaCalles } from '../../services/rutaCalles.js';
import { separarCapas } from '../../services/seguimiento.js';

const CENTRO_PANAMA = [8.9824, -79.5199];
const OSM_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATRIBUCION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

const aLatLng = (feature) => {
  const [lng, lat] = feature.geometry.coordinates;
  return [lat, lng];
};

export const MAX_RUTAS_CACHE = 20;

/** Inserta en el Map y, si supera el tope, borra la entrada más vieja (orden de inserción). */
export function guardarAcotado(mapa, clave, valor, max = MAX_RUTAS_CACHE) {
  mapa.set(clave, valor);
  while (mapa.size > max) mapa.delete(mapa.keys().next().value);
}

/** Marcador de la posición actual: punto pulsante en divIcon (evita depender de imágenes del bundle). */
const iconoPosicion = L.divIcon({
  className: 'tc-mapa__posicion',
  html: '<span class="tc-mapa__posicion-punto"></span>',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

/**
 * Mapa Leaflet con OpenStreetMap: ruta, puntos de control y posición actual (AC-25).
 * Redibuja las capas cada vez que cambia el GeoJSON (AC-27), sin recrear el mapa.
 */
export function MapaEnvio({ geojson }) {
  const contenedor = useRef(null);
  const mapa = useRef(null);
  const capas = useRef(null);
  const rutasCache = useRef(new Map());

  useEffect(() => {
    const instancia = L.map(contenedor.current, { zoomControl: true, scrollWheelZoom: false }).setView(CENTRO_PANAMA, 9);
    L.tileLayer(OSM_URL, { maxZoom: 19, attribution: OSM_ATRIBUCION }).addTo(instancia);
    capas.current = L.layerGroup().addTo(instancia);
    mapa.current = instancia;
    return () => {
      instancia.remove();
      mapa.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapa.current || !capas.current) return;
    const grupo = capas.current;
    grupo.clearLayers();
    let cancelado = false;
    const { ruta, puntos, eventos, posicion } = separarCapas(geojson);
    const limites = [];

    if (ruta) {
      const linea = L.geoJSON(ruta, { style: { color: '#0b5fff', weight: 4, opacity: 0.55, dashArray: '8 8' } }).addTo(grupo);
      limites.push(linea.getBounds());
    }
    const recorrido = eventos.map(aLatLng);
    if (recorrido.length > 1) {
      const estilo = { color: '#065f46', weight: 5, opacity: 0.9 };
      // Caché por coordenadas: solo se consulta OSRM cuando la lista de puntos cambia de verdad.
      const clave = recorrido.map(([la, ln]) => `${la},${ln}`).join(';');
      const guardada = rutasCache.current.get(clave);
      if (Array.isArray(guardada)) {
        L.polyline(guardada, estilo).addTo(grupo); // sin parpadeo a línea recta
      } else {
        // Línea recta de inmediato (respaldo); si OSRM responde, se reemplaza por la ruta por calles.
        const recta = L.polyline(recorrido, estilo).addTo(grupo);
        let pendiente = guardada;
        if (!pendiente) {
          pendiente = obtenerRutaCalles(recorrido).then((r) => {
            if (r) rutasCache.current.set(clave, r);
            else rutasCache.current.delete(clave); // fallo: se reintentará si cambia el GeoJSON
            return r;
          });
          guardarAcotado(rutasCache.current, clave, pendiente);
        }
        pendiente.then((porCalles) => {
          if (cancelado || !porCalles || !grupo.hasLayer(recta)) return;
          grupo.removeLayer(recta);
          L.polyline(porCalles, estilo).addTo(grupo);
        });
      }
    }
    for (const p of puntos) {
      const { nombre, orden, visitado, radio_m: radio } = p.properties;
      const centro = aLatLng(p);
      L.circle(centro, { radius: radio ?? 200, color: visitado ? '#065f46' : '#64748b', weight: 1, fillOpacity: 0.12 }).addTo(grupo);
      L.circleMarker(centro, {
        radius: 9,
        color: '#ffffff',
        weight: 2,
        fillColor: visitado ? '#065f46' : '#64748b',
        fillOpacity: 1,
      })
        .bindTooltip(`${orden ?? ''}. ${nombre}${visitado ? ' · visitado' : ''}`)
        .addTo(grupo);
      limites.push(L.latLngBounds([centro, centro]));
    }
    if (posicion) {
      L.marker(aLatLng(posicion), { icon: iconoPosicion, title: 'Posición actual', keyboard: false })
        .bindTooltip('Posición actual', { direction: 'top' })
        .addTo(grupo);
      limites.push(L.latLngBounds([aLatLng(posicion), aLatLng(posicion)]));
    }
    if (limites.length) {
      const todos = limites.reduce((acc, b) => acc.extend(b), L.latLngBounds(limites[0].getSouthWest(), limites[0].getNorthEast()));
      mapa.current.fitBounds(todos, { padding: [32, 32], maxZoom: 14 });
    }
    return () => {
      cancelado = true;
    };
  }, [geojson]);

  return <div ref={contenedor} className="tc-mapa" role="region" aria-label="Mapa del recorrido del envío" data-testid="mapa-envio" />;
}
