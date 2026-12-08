import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext.jsx';
import { RegistrarEventoPage } from '../pages/operador/RegistrarEventoPage.jsx';
import { obtenerRutaConPuntos } from '../services/operadorService.js';
import { crearTokenDemo, USUARIOS_DEMO } from '../data/mockData.js';

const operador = USUARIOS_DEMO.find((u) => u.rol === 'operador');
const json = (status, cuerpo) => new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } });
const enProduccion = () => {
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_MODO_DEMO', '');
};
const RUTA_ID = '20000000-0000-4000-8000-0000000000aa';
// Forma real de GET /rutas (apps/api/src/rutas/service.js): puntos con punto_control_id, lat, lng y radio_m.
const RUTAS_API = [
  { id: RUTA_ID, nombre: 'Ruta de la API', internacional: true, puntos: [
    { orden: 2, punto_control_id: '10000000-0000-4000-8000-000000000002', codigo: 'API-B', nombre: 'Punto B de la API', lat: 8.97, lng: -79.6, radio_m: 250, tiempo_estimado_min: 30 },
    { orden: 1, punto_control_id: '10000000-0000-4000-8000-000000000001', codigo: 'API-A', nombre: 'Punto A de la API', lat: 9.35, lng: -79.9, radio_m: 300, tiempo_estimado_min: 0 },
  ] },
];
const apiSimulada = () =>
  vi.fn(async (url) => {
    const u = String(url);
    if (u.endsWith('/rutas')) return json(200, RUTAS_API);
    if (u.includes('/envios/TC-0500')) return json(200, { id: 'e', codigo: 'TC-0500', estado: 'RECOLECTADO', ruta_id: RUTA_ID, cliente_id: 'c', eta: null });
    return json(404, { error: { codigo: 'NO_ENCONTRADO', mensaje: 'no existe' } });
  });
const pintar = () =>
  render(
    <AuthProvider initialSession={{ token: crearTokenDemo(operador), usuario: operador, modoDemo: false }}>
      <MemoryRouter initialEntries={['/operador/registrar?codigo=TC-0500']}><RegistrarEventoPage /></MemoryRouter>
    </AuthProvider>,
  );

describe('Puntos de control del operador desde la API (calidad #35)', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  test('GET /rutas: los puntos salen de la ruta del envío, en orden y sin datos demo', async () => {
    enProduccion();
    vi.stubGlobal('fetch', apiSimulada());
    const ruta = await obtenerRutaConPuntos(RUTA_ID);
    expect(ruta.puntos.map((p) => p.codigo)).toEqual(['API-A', 'API-B']);
    expect(ruta.puntos[0]).toMatchObject({ id: '10000000-0000-4000-8000-000000000001', lat: 9.35, radio_m: 300 });
  });

  test('la pantalla de registro lista los puntos de la API y usa su id al seleccionar', async () => {
    enProduccion();
    vi.stubGlobal('fetch', apiSimulada());
    pintar();
    expect(await screen.findByRole('option', { name: /API-A — Punto A de la API/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /API-B/i })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /PTY-|COL-|DAV-/i })).toBeNull();
    expect(screen.getByLabelText('Punto de control')).toHaveValue('10000000-0000-4000-8000-000000000001');
  });

  test('producción: con la API caída no hay puntos demo: error con Reintentar y registro deshabilitado', async () => {
    enProduccion();
    const f = vi.fn().mockResolvedValue(json(503, {}));
    vi.stubGlobal('fetch', f);
    pintar();
    expect(await screen.findByText(/No se pudo cargar el envío ni sus puntos de control/i)).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /PTY-|COL-/i })).toBeNull();
    expect(screen.getByRole('button', { name: /Confirmar registro/i })).toBeDisabled();
    f.mockImplementation(apiSimulada());
    fireEvent.click(screen.getByRole('button', { name: /Reintentar/i }));
    expect(await screen.findByRole('option', { name: /API-A/i })).toBeInTheDocument();
  });

  test('una ruta inexistente en la API da error claro (no cae a demo)', async () => {
    enProduccion();
    vi.stubGlobal('fetch', apiSimulada());
    await expect(obtenerRutaConPuntos('00000000-0000-4000-8000-000000000000')).rejects.toMatchObject({ codigo: 'RUTA_NO_ENCONTRADA' });
  });
});

describe('Registro simulado con sesión real (VITE_MODO_DEMO)', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  test('si la API no responde y el demo está permitido, el registro se marca simulado y se avisa', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('red')));
    const { registrarEventoEnvio } = await import('../services/operadorService.js');
    const { EVENTO_DEMO_ACTIVO } = await import('../config/modoDemo.js');
    const alActivar = vi.fn();
    window.addEventListener(EVENTO_DEMO_ACTIVO, alActivar);
    const r = await registrarEventoEnvio('TC-0002', {
      estado: 'RECOLECTADO',
      punto_control_id: '10000000-0000-0000-0000-000000000001',
      ubicacion: { lat: 8.9586, lng: -79.5662, precision_m: 10 },
      registrado_en: new Date().toISOString(),
    });
    window.removeEventListener(EVENTO_DEMO_ACTIVO, alActivar);
    expect(r.simulado).toBe(true);
    expect(alActivar).toHaveBeenCalled();
  });
});
