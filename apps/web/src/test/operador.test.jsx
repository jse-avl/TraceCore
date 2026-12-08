import { describe, test, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext.jsx';
import { EscanearPage } from '../pages/operador/EscanearPage.jsx';
import { RegistrarEventoPage } from '../pages/operador/RegistrarEventoPage.jsx';
import { crearTokenDemo, USUARIOS_DEMO } from '../data/mockData.js';
import { siguienteEstadoSugerido } from '../services/operadorService.js';

function renderOperador(ui, ruta = '/operador') {
  const operador = USUARIOS_DEMO.find((u) => u.rol === 'operador');
  const sesion = { token: crearTokenDemo(operador), usuario: operador, modoDemo: true };
  return render(
    <AuthProvider initialSession={sesion}>
      <MemoryRouter initialEntries={[ruta]}>
        <Routes>
          <Route path="/operador" element={ui} />
          <Route path="/operador/registrar" element={ui} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('HU-07 PWA del operador: QR, GPS y reglas (AC-21, AC-22, AC-23)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  test('AC-21: sugiere el siguiente estado según secuencia nominal y ruta nacional/internacional', () => {
    expect(siguienteEstadoSugerido('CREADO', true)).toBe('RECOLECTADO');
    expect(siguienteEstadoSugerido('RECOLECTADO', true)).toBe('EN_TRANSITO');
    expect(siguienteEstadoSugerido('EN_TRANSITO', true)).toBe('EN_ADUANA');
    expect(siguienteEstadoSugerido('EN_TRANSITO', false)).toBe('EN_DISTRIBUCION');
    expect(siguienteEstadoSugerido('ENTREGADO', true)).toBeNull();
  });

  test('AC-21: al escanear o ingresar código QR muestra el envío y el siguiente estado sugerido', async () => {
    renderOperador(<EscanearPage />, '/operador');

    fireEvent.change(screen.getByLabelText(/Código manual del envío/i), {
      target: { value: 'TC-0002' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Buscar/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /TC-0002/i })).toBeInTheDocument();
      expect(screen.getByText(/Registrar RECOLECTADO/i)).toBeInTheDocument();
    });
  });

  test('AC-22: advierte cuando la precisión GPS supera 100 m antes de enviar', async () => {
    renderOperador(<RegistrarEventoPage />, '/operador/registrar?codigo=TC-0001');

    await waitFor(() => {
      expect(screen.getByText(/Simular GPS 180 m/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText(/Simular GPS 180 m/i));

    expect(screen.getByText(/Precisión GPS baja \(> 100 m\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Precisión: 180 m/i)).toBeInTheDocument();
  });

  test('AC-23: al recibir rechazo BR-08 explica el motivo en lenguaje llano', async () => {
    renderOperador(<RegistrarEventoPage />, '/operador/registrar?codigo=TC-0001');

    await waitFor(() => {
      expect(screen.getByText(/Simular 1,6 km lejos/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText(/Simular 1,6 km lejos/i));
    fireEvent.click(screen.getByRole('button', { name: /Confirmar registro/i }));

    await waitFor(() => {
      expect(screen.getByText('BR-08')).toBeInTheDocument();
      expect(screen.getByText(/fuera del radio permitido/i)).toBeInTheDocument();
    });
  });
});
