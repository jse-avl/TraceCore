import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { EventEmitter } from 'node:events';
import { AuthProvider } from '../context/AuthContext.jsx';
import { AppRoutes } from '../App.jsx';
import { crearTokenDemo, USUARIOS_DEMO } from '../data/mockData.js';
import { listarEnvios, obtenerRastreo } from '../services/rastreoService.js';
import { useSeguimientoEnvio } from '../services/useSeguimientoEnvio.js';
import { EVENTO_SESION_EXPIRADA } from '../services/apiClient.js';

vi.mock('../components/seguimiento/MapaEnvio.jsx', () => ({ MapaEnvio: () => <div data-testid="mapa-envio" /> }));

const cliente = USUARIOS_DEMO.find((u) => u.rol === 'cliente');
const json = (status, cuerpo) => new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } });
const enProduccion = () => {
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_MODO_DEMO', '');
};
const pintar = (ruta, modoDemo = false) =>
  render(
    <AuthProvider initialSession={{ token: crearTokenDemo(cliente), usuario: cliente, modoDemo }}>
      <MemoryRouter initialEntries={[ruta]}><AppRoutes /></MemoryRouter>
    </AuthProvider>,
  );

describe('Portal del cliente sin datos ficticios en producción (calidad #36)', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  test.each([
    ['5xx', () => Promise.resolve(json(503, {}))],
    ['red caída', () => Promise.reject(new TypeError('red'))],
    ['404 sin cuerpo de la API', () => Promise.resolve(new Response('', { status: 404 }))],
  ])('producción: %s NO devuelve envíos ni GeoJSON demo', async (_n, respuesta) => {
    enProduccion();
    vi.stubGlobal('fetch', vi.fn(respuesta));
    await expect(listarEnvios()).rejects.toBeTruthy();
    await expect(obtenerRastreo('TC-0001')).rejects.toBeTruthy();
  });

  test('producción: la lista muestra el error con "Reintentar" y no los envíos TC-000x; reintentar recupera', async () => {
    enProduccion();
    const user = userEvent.setup();
    const f = vi.fn().mockResolvedValueOnce(json(503, {})).mockResolvedValue(json(200, [{ id: 'a', codigo: 'TC-0100', estado: 'CREADO', eta: null }]));
    vi.stubGlobal('fetch', f);
    pintar('/cliente');
    expect(await screen.findByText(/No se pudieron cargar tus envíos/i)).toBeInTheDocument();
    expect(screen.queryByText('TC-0001')).toBeNull();
    await user.click(screen.getByRole('button', { name: /Reintentar/i }));
    expect(await screen.findByRole('link', { name: /Ver envío TC-0100/i })).toBeInTheDocument();
  });

  test('producción: el detalle con la API caída muestra error y reintento, sin mapa demo', async () => {
    enProduccion();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(500, {})));
    pintar('/cliente/envios/TC-0001');
    expect(await screen.findByText(/No se pudo cargar el envío/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reintentar/i })).toBeInTheDocument();
    expect(screen.queryByTestId('mapa-envio')).toBeNull();
  });

  test('desarrollo: el respaldo demo muestra aviso visible de datos ficticios', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('red')));
    pintar('/cliente');
    expect(await screen.findByText(/Los envíos mostrados son ficticios/i)).toBeInTheDocument();
  });
});

function Sonda({ crear }) {
  const s = useSeguimientoEnvio('TC-0001', { crear });
  return <span data-testid="aviso">{s.aviso ?? ''}</span>;
}

describe('Socket del portal (calidad #36, no bloqueantes)', () => {
  afterEach(() => vi.unstubAllGlobals());

  test('si suscribir responde ok:false se avisa al usuario', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('red')));
    const socket = Object.assign(new EventEmitter(), { disconnect: vi.fn() });
    const emitOriginal = socket.emit.bind(socket);
    socket.emit = (n, p, ack) => (n === 'suscribir' ? ack({ ok: false, error: { codigo: 'NO_ENCONTRADO', mensaje: 'Envío no encontrado' } }) : emitOriginal(n, p, ack));
    render(<AuthProvider initialSession={{ token: crearTokenDemo(cliente), usuario: cliente, modoDemo: false }}><Sonda crear={() => socket} /></AuthProvider>);
    act(() => emitOriginal('connect'));
    await waitFor(() => expect(screen.getByTestId('aviso')).toHaveTextContent('Envío no encontrado'));
  });

  test('connect_error NO_AUTENTICADO dispara el cierre de sesión', () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('red')));
    const socket = Object.assign(new EventEmitter(), { disconnect: vi.fn() });
    const alExpirar = vi.fn();
    window.addEventListener(EVENTO_SESION_EXPIRADA, alExpirar);
    render(<AuthProvider initialSession={{ token: crearTokenDemo(cliente), usuario: cliente, modoDemo: false }}><Sonda crear={() => socket} /></AuthProvider>);
    act(() => socket.emit('connect_error', Object.assign(new Error('NO_AUTENTICADO'), { data: { codigo: 'NO_AUTENTICADO' } })));
    expect(alExpirar).toHaveBeenCalled();
    window.removeEventListener(EVENTO_SESION_EXPIRADA, alExpirar);
  });
});
