import { describe, test, expect, vi, afterEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import L from 'leaflet';

vi.mock('../services/rutaCalles.js', async (orig) => ({ ...(await orig()), obtenerRutaCalles: vi.fn() }));

import { obtenerRutaCalles as real } from '../services/rutaCalles.js';
import { MapaEnvio, guardarAcotado, MAX_RUTAS_CACHE } from '../components/seguimiento/MapaEnvio.jsx';

const { obtenerRutaCalles: ruta } = await vi.importActual('../services/rutaCalles.js');
const PUNTOS = [[8.98, -79.52], [9.0, -79.5], [9.1, -79.4]];

const routerOk = () => ({
  route: (_wp, cb) => cb(null, [{ coordinates: [L.latLng(8.98, -79.52), L.latLng(8.99, -79.51), L.latLng(9.1, -79.4)] }]),
});

describe('Ruta por calles con OSRM / Leaflet Routing Machine', () => {
  afterEach(() => vi.useRealTimers());

  test('usa la ruta de OSRM cuando la llamada responde bien', async () => {
    const r = await ruta(PUNTOS, { crearRouter: async () => routerOk() });
    expect(r).toEqual([[8.98, -79.52], [8.99, -79.51], [9.1, -79.4]]);
  });

  test('devuelve null (línea recta) si OSRM falla', async () => {
    const r = await ruta(PUNTOS, { crearRouter: async () => ({ route: (_w, cb) => cb({ status: -1 }) }) });
    expect(r).toBeNull();
  });

  test('devuelve null si OSRM tarda más del timeout', async () => {
    vi.useFakeTimers();
    const p = ruta(PUNTOS, { timeout: 4000, crearRouter: async () => ({ route: () => {} }) });
    await vi.advanceTimersByTimeAsync(4001);
    expect(await p).toBeNull();
  });

  test('con un solo punto no consulta ni dibuja ruta', async () => {
    const crearRouter = vi.fn();
    expect(await ruta([PUNTOS[0]], { crearRouter })).toBeNull();
    expect(crearRouter).not.toHaveBeenCalled();
  });
});

describe('MapaEnvio: polilínea de eventos', () => {
  const geojson = {
    type: 'FeatureCollection',
    features: PUNTOS.map((c, i) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [c[1], c[0]] },
      properties: { tipo: 'evento', id: i },
    })),
  };
  const verdes = (esp) => esp.mock.calls.filter(([, o]) => o?.color === '#065f46' && o?.weight === 5);

  test('dibuja la ruta por calles cuando OSRM responde', async () => {
    const esp = vi.spyOn(L, 'polyline');
    real.mockResolvedValue([[8.98, -79.52], [8.985, -79.515], [8.99, -79.51], [9.1, -79.4]]);
    render(<MapaEnvio geojson={geojson} />);
    await waitFor(() => expect(real).toHaveBeenCalledWith(PUNTOS));
    await waitFor(() => expect(verdes(esp)).toHaveLength(2));
    expect(verdes(esp)[0][0]).toEqual(PUNTOS); // recta de respaldo
    expect(verdes(esp)[1][0]).toHaveLength(4); // ruta por calles
    esp.mockRestore();
  });

  test('conserva la línea recta si OSRM falla', async () => {
    const esp = vi.spyOn(L, 'polyline');
    real.mockResolvedValue(null);
    render(<MapaEnvio geojson={geojson} />);
    await waitFor(() => expect(real).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(verdes(esp)).toHaveLength(1);
    expect(verdes(esp)[0][0]).toEqual(PUNTOS);
    esp.mockRestore();
  });

  test('no vuelve a llamar a OSRM si los puntos son los mismos', async () => {
    real.mockClear();
    real.mockResolvedValue([[8.98, -79.52], [8.99, -79.51], [9.1, -79.4]]);
    const { rerender } = render(<MapaEnvio geojson={geojson} />);
    await waitFor(() => expect(real).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 20));
    // Nuevo objeto GeoJSON (tick de socket) con las mismas coordenadas.
    rerender(<MapaEnvio geojson={structuredClone(geojson)} />);
    await new Promise((r) => setTimeout(r, 20));
    expect(real).toHaveBeenCalledTimes(1);
    // Un punto nuevo sí vuelve a pedir la ruta.
    const mas = structuredClone(geojson);
    mas.features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [-79.3, 9.2] }, properties: { tipo: 'evento', id: 9 } });
    rerender(<MapaEnvio geojson={mas} />);
    await waitFor(() => expect(real).toHaveBeenCalledTimes(2));
  });
});

test('la caché de rutas se acota a las últimas 20 entradas', () => {
  const m = new Map();
  for (let i = 0; i < 25; i++) guardarAcotado(m, `k${i}`, i);
  expect(m.size).toBe(MAX_RUTAS_CACHE);
  expect(m.has('k4')).toBe(false);
  expect(m.has('k5')).toBe(true);
});
