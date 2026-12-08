import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext.jsx';
import { AppRoutes } from '../App.jsx';
import { ALERTAS_DEMO, crearTokenDemo, USUARIOS_DEMO, RUTAS_DEMO } from '../data/mockData.js';
import { formatearPorcentaje, prepararCumplimiento, prepararDemoras } from '../services/tablero.js';
import { actualizarAlerta, crearEnvio, descargarInforme } from '../services/supervisorService.js';

vi.mock('qrcode', () => ({ default: { toDataURL: vi.fn(async (t) => `data:image/png;base64,${btoa(t)}`) } }));

const supervisor = USUARIOS_DEMO.find((u) => u.rol === 'supervisor');
const pintar = (ruta) =>
  render(
    <AuthProvider initialSession={{ token: crearTokenDemo(supervisor), usuario: supervisor, modoDemo: true }}>
      <MemoryRouter initialEntries={[ruta]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );

describe('Preparación de datos del dashboard (AC-28)', () => {
  test('formatea el porcentaje y tolera null (sin entregas con ETA)', () => {
    expect(formatearPorcentaje(92)).toBe('92%');
    expect(formatearPorcentaje(87.456)).toBe('87.5%');
    expect(formatearPorcentaje(null)).toBe('Sin datos');
  });
  test('ordena las demoras de mayor a menor y marca las que superan el umbral', () => {
    const d = prepararDemoras([{ punto_control: 'A', demora_min_promedio: 10, llegadas: 1 }, { punto_control: 'B', demora_min_promedio: 75.26, llegadas: 4 }], 60);
    expect(d.etiquetas).toEqual(['B', 'A']);
    expect(d.valores).toEqual([75.3, 10]);
    expect(d.sobreUmbral).toEqual([true, false]);
  });
  test('cumplimiento acota el porcentaje y maneja la ausencia de datos', () => {
    expect(prepararCumplimiento(92)).toEqual({ aTiempo: 92, conDemora: 8, hayDatos: true });
    expect(prepararCumplimiento(null).hayDatos).toBe(false);
  });
});


const json = (status, cuerpo) => new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } });
const enProduccion = () => {
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_MODO_DEMO', '');
};
const sesionReal = { token: crearTokenDemo(supervisor), usuario: supervisor, modoDemo: false };
const pintarReal = (ruta) =>
  render(
    <AuthProvider initialSession={sesionReal}>
      <MemoryRouter initialEntries={[ruta]}><AppRoutes /></MemoryRouter>
    </AuthProvider>,
  );

/** API simulada con estado: GET/PATCH de alertas, rutas y clientes; POST /envios configurable. */
function apiSimulada({ postEnvios = () => json(201, { id: 'x', codigo: 'TC-0100', estado: 'CREADO' }), patchAlerta = null } = {}) {
  const alertas = ALERTAS_DEMO.map((a) => ({ ...a }));
  return vi.fn(async (url, opts = {}) => {
    const u = String(url);
    const m = opts.method || 'GET';
    if (u.includes('/alertas/') && m === 'PATCH') {
      if (patchAlerta) return patchAlerta();
      const a = alertas.find((x) => u.endsWith(x.id));
      a.estado = JSON.parse(opts.body).estado;
      return json(200, a);
    }
    if (u.includes('/alertas')) {
      const e = new URL(u, 'http://x').searchParams.get('estado');
      return json(200, alertas.filter((a) => !e || a.estado === e));
    }
    if (u.includes('/rutas')) return json(200, RUTAS_DEMO);
    if (u.includes('/clientes')) return json(200, [{ id: USUARIOS_DEMO[2].id, nombre: 'Cliente Demo', email: 'c@x' }]);
    if (u.includes('/envios') && m === 'POST') return postEnvios();
    if (u.includes('/envios')) return json(200, []);
    if (u.includes('/informes')) return json(200, { filtros: {}, generado_en: new Date().toISOString(), resumen: { total_envios: 1, entregados: 0, total_alertas: 0, por_estado: {} }, envios: [{ codigo: 'TC-0001', cliente: 'Cliente Demo', ruta: 'R', estado: 'CREADO', eta: null, alertas: 0 }] });
    return json(404, {});
  });
}

describe('HU-09 Panel del supervisor', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  test('AC-28: el dashboard muestra envíos activos, % a tiempo, alertas abiertas y las gráficas', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('red')));
    pintar('/supervisor');
    expect(await screen.findByText('92%')).toBeInTheDocument();
    expect(screen.getByText('Envíos activos')).toBeInTheDocument();
    expect(screen.getByText('Alertas abiertas')).toBeInTheDocument();
    const grafica = screen.getByRole('img', { name: /Demora promedio por punto de control/i });
    expect(JSON.parse(grafica.dataset.etiquetas)).toContain('Aduana Tocumen');
    expect(screen.getByRole('img', { name: /Entregas por día/i })).toBeInTheDocument();
    expect(screen.getByText(/Las cifras mostradas son ficticias/i)).toBeInTheDocument();
  });

  test('calidad #37: en producción un 5xx NO muestra cifras inventadas: error con Reintentar', async () => {
    enProduccion();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(503, {})));
    pintarReal('/supervisor');
    expect(await screen.findByText(/No se pudo cargar el panel/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reintentar/i })).toBeInTheDocument();
    expect(screen.queryByText('92%')).toBeNull();
    expect(screen.queryByRole('img', { name: /Demora promedio/i })).toBeNull();
  });

  test('AC-29: reconocer y resolver cambia el estado en la API y la alerta deja de contar como abierta', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', apiSimulada());
    pintarReal('/supervisor/alertas');
    const art = () => screen.getByRole('article', { name: /Alerta RETRASO del envío TC-0001/i });
    await screen.findByRole('article', { name: /Alerta RETRASO/i });
    await user.click(within(art()).getByRole('button', { name: /Reconocer/i }));
    await waitFor(() => expect(within(art()).getByText('reconocida')).toBeInTheDocument());
    await user.click(within(art()).getByRole('button', { name: /Resolver/i }));
    await waitFor(() => expect(within(art()).getByText('resuelta')).toBeInTheDocument());
    await user.selectOptions(screen.getByLabelText('Estado'), 'abierta');
    await waitFor(() => expect(screen.getByText(/No hay alertas con estos filtros/i)).toBeInTheDocument());
  });

  test('calidad #37: si la API falla al actualizar una alerta, el error se muestra y el estado NO cambia', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', apiSimulada({ patchAlerta: () => json(503, {}) }));
    pintarReal('/supervisor/alertas');
    const tarjeta = await screen.findByRole('article', { name: /Alerta RETRASO/i });
    await user.click(within(tarjeta).getByRole('button', { name: /Resolver/i }));
    expect(await screen.findByText(/No se pudo completar la acción/i)).toBeInTheDocument();
    expect(within(screen.getByRole('article', { name: /Alerta RETRASO/i })).getByText('abierta')).toBeInTheDocument();
  });

  test('AC-29: la API rechaza retroceder de estado (409) y el servicio lo propaga', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(409, { error: { codigo: 'TRANSICION_INVALIDA', mensaje: 'no retrocede' } })));
    await expect(actualizarAlerta('id', 'abierta')).rejects.toMatchObject({ status: 409 });
  });

  test('AC-30: al crear un envío se muestra el QR del código que devolvió la API', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', apiSimulada());
    pintarReal('/supervisor/envios');
    await user.click(await screen.findByRole('button', { name: /Nuevo envío/i }));
    await user.selectOptions(await screen.findByLabelText('Ruta'), RUTAS_DEMO[0].id);
    await user.selectOptions(await screen.findByLabelText('Cliente'), USUARIOS_DEMO[2].id);
    await user.click(screen.getByRole('button', { name: /Crear y generar QR/i }));
    const panel = await screen.findByRole('region', { name: /QR del envío TC-0100/i });
    expect(await within(panel).findByAltText(/Código QR del envío TC-0100/i)).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: /Imprimir QR/i })).toBeInTheDocument();
  });

  test('calidad #37: con la API caída crear envío falla: sin código TC inventado ni QR', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', apiSimulada({ postEnvios: () => json(503, {}) }));
    pintarReal('/supervisor/envios');
    await user.click(await screen.findByRole('button', { name: /Nuevo envío/i }));
    await user.selectOptions(await screen.findByLabelText('Ruta'), RUTAS_DEMO[0].id);
    await user.selectOptions(await screen.findByLabelText('Cliente'), USUARIOS_DEMO[2].id);
    await user.click(screen.getByRole('button', { name: /Crear y generar QR/i }));
    expect(await screen.findByText(/No se pudo completar la acción/i)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /QR del envío/i })).toBeNull();
  });

  test('calidad #37: crearEnvio con red caída rechaza (no simula), incluso en desarrollo', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('red')));
    await expect(crearEnvio({ cliente_id: 'c', ruta_id: 'r' })).rejects.toBeTruthy();
  });

  test('AC-38: la vista previa del informe lista los envíos y valida el rango de fechas', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', apiSimulada());
    pintarReal('/supervisor/informes');
    fireEvent.change(await screen.findByLabelText('Desde'), { target: { value: '2026-12-10' } });
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-12-01' } });
    expect(screen.getByText(/anterior o igual a la final/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Vista previa/i })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-12-20' } });
    await user.click(screen.getByRole('button', { name: /Vista previa/i }));
    expect(within(await screen.findByRole('table')).getByText('TC-0001')).toBeInTheDocument();
  });

  test('AC-39 y AC-40: sin API la descarga PDF/Excel explica que requiere la API', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('red')));
    await expect(descargarInforme({}, 'pdf')).rejects.toMatchObject({ codigo: 'API_NO_DISPONIBLE' });
  });
});
