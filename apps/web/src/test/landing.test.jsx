import { describe, test, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext.jsx';
import { AppRoutes } from '../App.jsx';

function renderLanding(sesion = { token: null, usuario: null, modoDemo: false }) {
  return render(
    <AuthProvider initialSession={sesion}>
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('Landing pública en /', () => {
  beforeEach(() => localStorage.clear());

  test('muestra el lema, las secciones y el pie', () => {
    renderLanding();
    expect(screen.getByRole('heading', { level: 1, name: /visible de origen a entrega/i })).toBeInTheDocument();
    for (const t of ['El problema', 'Para quién es', 'Funciones clave']) {
      expect(screen.getByRole('heading', { level: 2, name: t })).toBeInTheDocument();
    }
    expect(screen.getByText(/Proyecto final Tópicos Especiales II · UTP/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /repositorio/i })).toHaveAttribute(
      'href',
      'https://github.com/jse-avl/TraceCore',
    );
    screen.getAllByRole('img').forEach((img) => expect(img).toHaveAttribute('alt', expect.stringMatching(/\S/)));
  });

  test('sin sesión, "Iniciar sesión" lleva a /login', () => {
    renderLanding();
    expect(screen.getByRole('link', { name: 'Iniciar sesión' })).toHaveAttribute('href', '/login');
  });

  test('con sesión, "Ir a mi panel" lleva a la ruta del rol', () => {
    renderLanding({
      token: 't',
      usuario: { id: 1, nombre: 'Sup', email: 's@x.com', rol: 'supervisor' },
      modoDemo: false,
    });
    expect(screen.getByRole('link', { name: 'Ir a mi panel' })).toHaveAttribute('href', '/supervisor');
  });
});
