import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext.jsx';
import { AppRoutes } from '../App.jsx';
import { crearTokenDemo, USUARIOS_DEMO, RUTAS_DEMO } from '../data/mockData.js';
import { formatearPorcentaje, prepararCumplimiento, prepararDemoras } from '../services/tablero.js';
import { actualizarAlerta, descargarInforme } from '../services/supervisorService.js';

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

describe('HU-09 Panel del supervisor', () => {
  beforeEach(() => localStorage.clear());

  test('AC-28: el dashboard muestra envíos activos, % a tiempo, alertas abiertas y la gráfica de demoras', async () => {
    pintar('/supervisor');
    expect(await screen.findByText('92%')).toBeInTheDocument();
    expect(screen.getByText('Envíos activos')).toBeInTheDocument();
    expect(screen.getByText('Alertas abiertas')).toBeInTheDocument();
    const grafica = screen.getByRole('img', { name: /Demora promedio por punto de control/i });
    expect(grafica).toHaveAttribute('data-tipo', 'bar');
    expect(JSON.parse(grafica.dataset.etiquetas)).toContain('Aduana Tocumen');
  });

  test('AC-29: reconocer y resolver cambia el estado y la alerta deja de contar como abierta', async () => {
    const user = userEvent.setup();
    pintar('/supervisor/alertas');
    const tarjeta = await screen.findByRole('article', { name: /Alerta RETRASO del envío TC-0001/i });
    expect(within(tarjeta).getByText('abierta')).toBeInTheDocument();

    await user.click(within(tarjeta).getByRole('button', { name: /Reconocer/i }));
    await waitFor(() => expect(within(screen.getByRole('article', { name: /Alerta RETRASO/i })).getByText('reconocida')).toBeInTheDocument());

    await user.click(within(screen.getByRole('article', { name: /Alerta RETRASO/i })).getByRole('button', { name: /Resolver/i }));
    await waitFor(() => expect(within(screen.getByRole('article', { name: /Alerta RETRASO/i })).getByText('resuelta')).toBeInTheDocument());
    expect(within(screen.getByRole('article', { name: /Alerta RETRASO/i })).queryByRole('button')).toBeNull();

    await user.selectOptions(screen.getByLabelText('Estado'), 'abierta');
    await waitFor(() => expect(screen.getByText(/No hay alertas con estos filtros/i)).toBeInTheDocument());
  });

  test('AC-29: una alerta no puede retroceder de estado', async () => {
    await expect(actualizarAlerta('50000000-0000-0000-0000-000000000001', 'abierta')).rejects.toMatchObject({ status: 409 });
  });

  test('AC-30: al crear un envío se muestra su QR imprimible con el código', async () => {
    const user = userEvent.setup();
    pintar('/supervisor/envios');
    await user.click(await screen.findByRole('button', { name: /Nuevo envío/i }));
    await user.selectOptions(await screen.findByLabelText('Ruta'), RUTAS_DEMO[0].id);
    await user.click(screen.getByRole('button', { name: /Crear y generar QR/i }));
    const panel = await screen.findByRole('region', { name: /QR del envío TC-0004/i });
    expect(await within(panel).findByAltText(/Código QR del envío TC-0004/i)).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: /Imprimir QR/i })).toBeInTheDocument();
  });

  test('AC-30: el formulario no permite crear con un cliente inválido', async () => {
    const user = userEvent.setup();
    pintar('/supervisor/envios');
    await user.click(await screen.findByRole('button', { name: /Nuevo envío/i }));
    const cliente = screen.getByLabelText(/Cliente \(ID\)/i);
    await user.clear(cliente);
    await user.type(cliente, 'no-es-uuid');
    expect(screen.getByText(/UUID válido/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Crear y generar QR/i })).toBeDisabled();
  });

  test('AC-38: la vista previa del informe lista los envíos y valida el rango de fechas', async () => {
    const user = userEvent.setup();
    pintar('/supervisor/informes');
    fireEvent.change(await screen.findByLabelText('Desde'), { target: { value: '2026-12-10' } });
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-12-01' } });
    expect(screen.getByText(/anterior o igual a la final/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Vista previa/i })).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-12-20' } });
    await user.click(screen.getByRole('button', { name: /Vista previa/i }));
    const tabla = await screen.findByRole('table');
    expect(within(tabla).getByText('TC-0001')).toBeInTheDocument();
  });

  test('AC-39 y AC-40: sin API la descarga PDF/Excel explica que requiere la API', async () => {
    await expect(descargarInforme({}, 'pdf')).rejects.toMatchObject({ codigo: 'API_NO_DISPONIBLE' });
    const user = userEvent.setup();
    pintar('/supervisor/informes');
    await user.click(await screen.findByRole('button', { name: /^PDF$/ }));
    expect(await screen.findByText(/requiere la API en ejecución/i)).toBeInTheDocument();
  });
});
