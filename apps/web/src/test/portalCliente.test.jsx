import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, act, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { EventEmitter } from 'node:events';
import { AuthProvider } from '../context/AuthContext.jsx';
import { AppRoutes } from '../App.jsx';
import { crearTokenDemo, USUARIOS_DEMO } from '../data/mockData.js';
import { useSeguimientoEnvio } from '../services/useSeguimientoEnvio.js';

vi.mock('../components/seguimiento/MapaEnvio.jsx', () => ({
  MapaEnvio: ({ geojson }) => <div data-testid="mapa-envio">{geojson.features.length} capas</div>,
}));

const cliente = USUARIOS_DEMO.find((u) => u.rol === 'cliente');
const sesion = (modoDemo) => ({ token: crearTokenDemo(cliente), usuario: cliente, modoDemo });

function pintar(ruta, modoDemo = true) {
  return render(
    <AuthProvider initialSession={sesion(modoDemo)}>
      <MemoryRouter initialEntries={[ruta]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('HU-08 Portal del cliente (AC-25, AC-26)', () => {
  beforeEach(() => localStorage.clear());

  test('lista los envíos del cliente con enlace al detalle', async () => {
    pintar('/cliente');
    const enlace = await screen.findByRole('link', { name: /Ver envío TC-0001/i });
    expect(enlace).toHaveAttribute('href', '/cliente/envios/TC-0001');
  });

  test('AC-25 y AC-26: el detalle muestra mapa y línea de tiempo con estado, punto y hora', async () => {
    pintar('/cliente/envios/TC-0001');
    expect(await screen.findByTestId('mapa-envio')).toBeInTheDocument();
    const lista = screen.getByRole('list', { name: /Línea de tiempo/i });
    expect(lista.querySelectorAll('li')).toHaveLength(2);
    expect(screen.getByText('Zona Libre de Colón')).toBeInTheDocument();
    expect(lista.querySelectorAll('time')).toHaveLength(2);
  });

  test('un envío inexistente muestra el error sin romper la pantalla', async () => {
    pintar('/cliente/envios/TC-9999');
    expect(await screen.findByText(/No se pudo cargar el envío/i)).toBeInTheDocument();
  });
});

function Sonda({ crear }) {
  const s = useSeguimientoEnvio('TC-0001', { crear });
  return (
    <div>
      <span data-testid="conectado">{String(s.conectado)}</span>
      <span data-testid="n">{s.lineaTiempo.length}</span>
      <span data-testid="estado">{s.geojson?.properties?.envio?.estado ?? ''}</span>
    </div>
  );
}

describe('AC-27 actualización en vivo y AC-63 reconexión', () => {
  test('evento.registrado actualiza línea de tiempo y estado sin recargar; reconectar vuelve a suscribir', async () => {
    const socket = Object.assign(new EventEmitter(), { disconnect: vi.fn() });
    const emitidos = [];
    const emitOriginal = socket.emit.bind(socket);
    socket.emit = (nombre, ...args) => {
      if (nombre === 'suscribir' || nombre === 'desuscribir') {
        emitidos.push(nombre);
        return true;
      }
      return emitOriginal(nombre, ...args);
    };
    const crear = vi.fn(() => socket);

    render(
      <AuthProvider initialSession={sesion(false)}>
        <Sonda crear={crear} />
      </AuthProvider>,
    );
    // Sin API en pruebas se usa el respaldo demo (2 eventos).
    await waitFor(() => expect(screen.getByTestId('n')).toHaveTextContent('2'));

    act(() => emitOriginal('connect'));
    expect(screen.getByTestId('conectado')).toHaveTextContent('true');
    expect(emitidos).toEqual(['suscribir']);

    act(() =>
      emitOriginal('evento.registrado', {
        envio: { codigo: 'TC-0001' },
        evento: { id: 'nuevo', estado: 'EN_DISTRIBUCION', punto_control_id: '10000000-0000-0000-0000-000000000002', ubicacion: { lat: 8.97, lng: -79.61 }, registrado_en: new Date().toISOString() },
        emitido_en: new Date().toISOString(),
      }),
    );
    expect(screen.getByTestId('n')).toHaveTextContent('3');
    expect(screen.getByTestId('estado')).toHaveTextContent('EN_DISTRIBUCION');

    act(() => emitOriginal('disconnect'));
    expect(screen.getByTestId('conectado')).toHaveTextContent('false');
    act(() => emitOriginal('connect'));
    expect(emitidos).toEqual(['suscribir', 'suscribir']);
  });

  test('evento de otro envío se ignora', async () => {
    const socket = Object.assign(new EventEmitter(), { disconnect: vi.fn() });
    const crear = () => socket;
    render(
      <AuthProvider initialSession={sesion(false)}>
        <Sonda crear={crear} />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('n')).toHaveTextContent('2'));
    act(() => socket.emit('evento.registrado', { envio: { codigo: 'TC-0002' }, evento: { id: 'x', estado: 'CREADO', ubicacion: { lat: 1, lng: 1 }, registrado_en: new Date().toISOString() } }));
    expect(screen.getByTestId('n')).toHaveTextContent('2');
  });
});
