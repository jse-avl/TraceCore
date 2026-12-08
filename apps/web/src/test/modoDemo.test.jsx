import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext.jsx';
import { AppRoutes } from '../App.jsx';
import { loginRequest } from '../services/apiClient.js';
import { conRespaldo, demoPermitido } from '../config/modoDemo.js';
import { crearTokenDemo, USUARIOS_DEMO } from '../data/mockData.js';

const enProduccion = () => {
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_MODO_DEMO', '');
};

describe('Política del modo demostración (calidad #26)', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  test('en desarrollo o con VITE_MODO_DEMO=true el demo está permitido; en producción no', () => {
    expect(demoPermitido()).toBe(true);
    enProduccion();
    expect(demoPermitido()).toBe(false);
    vi.stubEnv('VITE_MODO_DEMO', 'true');
    expect(demoPermitido()).toBe(true);
  });

  test('producción: con la API caída el login NO cae a un usuario demo con tracecore123', async () => {
    enProduccion();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fallo de red')));
    await expect(loginRequest('supervisor@tracecore.test', 'tracecore123')).rejects.toMatchObject({ codigo: 'API_NO_DISPONIBLE' });
  });

  test('producción: ante un 503 el login tampoco acepta el demo', async () => {
    enProduccion();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 503, headers: { 'content-type': 'application/json' } })));
    await expect(loginRequest('supervisor@tracecore.test', 'tracecore123')).rejects.toMatchObject({ status: 503 });
  });

  test('desarrollo: el respaldo demo sigue disponible para trabajar sin API', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fallo de red')));
    const r = await loginRequest('supervisor@tracecore.test', 'tracecore123');
    expect(r.modoDemo).toBe(true);
  });

  test('producción: conRespaldo relanza el error en lugar de devolver datos ficticios', async () => {
    enProduccion();
    await expect(conRespaldo(() => Promise.reject(new TypeError('red')), () => ['falso'])).rejects.toThrow('red');
    vi.unstubAllEnvs();
    await expect(conRespaldo(() => Promise.reject(new TypeError('red')), () => ['falso'])).resolves.toEqual({ datos: ['falso'], demo: true });
  });

  test('producción: la pantalla de login no ofrece el acceso rápido de demostración', () => {
    enProduccion();
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/login']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>,
    );
    expect(screen.getByRole('button', { name: /Entrar/i })).toBeInTheDocument();
    expect(screen.queryByText(/Acceso rápido de demostración/i)).toBeNull();
  });

  test('producción: un token demo guardado en localStorage se descarta', () => {
    enProduccion();
    const u = USUARIOS_DEMO[0];
    localStorage.setItem('tracecore_token', crearTokenDemo(u));
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/supervisor']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>,
    );
    expect(screen.getByRole('button', { name: /Entrar/i })).toBeInTheDocument();
    expect(localStorage.getItem('tracecore_token')).toBeNull();
  });

  test('un 401 de la API con sesión iniciada cierra la sesión', async () => {
    const u = USUARIOS_DEMO[0];
    localStorage.setItem('tracecore_token', crearTokenDemo(u));
    const { apiFetch } = await import('../services/apiClient.js');
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/supervisor']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>,
    );
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 401, headers: { 'content-type': 'application/json' } })));
    await expect(apiFetch('/auth/me')).rejects.toMatchObject({ status: 401 });
    expect(await screen.findByRole('button', { name: /Entrar/i })).toBeInTheDocument();
  });
});
