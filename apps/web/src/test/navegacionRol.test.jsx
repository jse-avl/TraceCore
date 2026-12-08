import { describe, test, expect, beforeEach } from 'vitest';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext.jsx';
import { AppRoutes } from '../App.jsx';
import { crearTokenDemo, USUARIOS_DEMO } from '../data/mockData.js';
import { NAVEGACION_POR_ROL } from '../config/navegacion.js';

function renderConRol(rol, rutaInicial) {
  const usuario = USUARIOS_DEMO.find((u) => u.rol === rol);
  const sesion = usuario
    ? { token: crearTokenDemo(usuario), usuario, modoDemo: true }
    : { token: null, usuario: null, modoDemo: false };

  return render(
    <AuthProvider initialSession={sesion}>
      <MemoryRouter initialEntries={[rutaInicial]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('HU-11 Sistema de diseño y navegación por rol (AC-33)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('AC-33: usuario no autenticado es redirigido a /login', () => {
    renderConRol(null, '/supervisor');
    expect(screen.getByRole('heading', { name: /TraceCore/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Entrar/i })).toBeInTheDocument();
  });

  test('AC-33: operador solo ve enlaces de operador y recibe 403 en rutas de supervisor o cliente', () => {
    const view = renderConRol('operador', '/operador');

    const navPrincipal = screen.getByRole('navigation', { name: /Navegación principal/i });
    const navMovil = screen.getByRole('navigation', { name: /Navegación móvil/i });

    expect(within(navPrincipal).getByText('Escanear')).toBeInTheDocument();
    expect(within(navMovil).getByText('Sin conexión')).toBeInTheDocument();
    expect(within(navPrincipal).queryByText('Dashboard')).not.toBeInTheDocument();
    expect(within(navPrincipal).queryByText('Mis envíos')).not.toBeInTheDocument();

    // Intentar entrar a ruta de supervisor
    view.unmount();
    renderConRol('operador', '/supervisor');
    expect(screen.getByText(/Acceso restringido \(403\)/i)).toBeInTheDocument();
  });

  test('AC-33: cliente solo ve enlaces de cliente y recibe 403 en rutas de operador o supervisor', () => {
    const view = renderConRol('cliente', '/cliente');

    const navPrincipal = screen.getByRole('navigation', { name: /Navegación principal/i });
    expect(within(navPrincipal).getByText('Mis envíos')).toBeInTheDocument();
    expect(within(navPrincipal).getByText('Avisos')).toBeInTheDocument();
    expect(within(navPrincipal).queryByText('Escanear')).not.toBeInTheDocument();
    expect(within(navPrincipal).queryByText('Alertas')).not.toBeInTheDocument();

    view.unmount();
    renderConRol('cliente', '/supervisor/alertas');
    expect(screen.getByText(/Acceso restringido \(403\)/i)).toBeInTheDocument();
  });

  test('AC-33: supervisor solo ve enlaces de supervisor y recibe 403 en rutas de operador', () => {
    const view = renderConRol('supervisor', '/supervisor');

    const navPrincipal = screen.getByRole('navigation', { name: /Navegación principal/i });
    expect(within(navPrincipal).getByText('Dashboard')).toBeInTheDocument();
    expect(within(navPrincipal).getByText('Envíos')).toBeInTheDocument();
    expect(within(navPrincipal).getByText('Alertas')).toBeInTheDocument();
    expect(within(navPrincipal).getByText('Informes')).toBeInTheDocument();
    expect(within(navPrincipal).queryByText('Escanear')).not.toBeInTheDocument();

    view.unmount();
    renderConRol('supervisor', '/operador');
    expect(screen.getByText(/Acceso restringido \(403\)/i)).toBeInTheDocument();
  });

  test('AC-33: login con credenciales inválidas muestra error y login demo navega al rol', async () => {
    renderConRol(null, '/login');

    fireEvent.change(screen.getByLabelText(/Correo electrónico/i), {
      target: { value: 'cliente@tracecore.test' },
    });
    fireEvent.change(screen.getByLabelText(/Contraseña/i), {
      target: { value: 'incorrecta123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Entrar/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/incorrectos/i);
    });

    // Acceso rápido demo como supervisor
    fireEvent.click(await screen.findByRole('button', { name: /supervisor/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Panel de supervisión/i })).toBeInTheDocument();
    });
  });

  test('AC-33: cada rol tiene su menú definido sin rutas cruzadas', () => {
    expect(NAVEGACION_POR_ROL.operador.every((i) => i.to.startsWith('/operador'))).toBe(true);
    expect(NAVEGACION_POR_ROL.cliente.every((i) => i.to.startsWith('/cliente'))).toBe(true);
    expect(NAVEGACION_POR_ROL.supervisor.every((i) => i.to.startsWith('/supervisor'))).toBe(true);
  });
});
