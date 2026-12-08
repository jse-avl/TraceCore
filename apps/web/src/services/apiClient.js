import { cargarDemo, demoPermitido } from '../config/modoDemo.js';

const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

export const EVENTO_SESION_EXPIRADA = 'tracecore:sesion-expirada';

export class ApiError extends Error {
  constructor(status, codigo, mensaje) {
    super(mensaje || 'Error de API');
    this.name = 'ApiError';
    this.status = status;
    this.codigo = codigo || null;
  }
}

function getStoredToken() {
  try {
    return localStorage.getItem('tracecore_token');
  } catch {
    return null;
  }
}

export async function apiFetch(path, options = {}) {
  const token = options.token ?? getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    // Token vencido o revocado: se avisa a la sesión para cerrarla (no aplica al login, que no envía token).
    if (response.status === 401 && token) {
      window.dispatchEvent(new CustomEvent(EVENTO_SESION_EXPIRADA));
    }
    let body = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    const err = body?.error;
    throw new ApiError(response.status, err?.codigo, err?.mensaje || response.statusText);
  }

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return response.json();
  }
  return response;
}

/**
 * Autenticación contra POST /api/v1/auth/login con respaldo demo cuando la API
 * no está disponible en local.
 */
export async function loginRequest(email, password) {
  try {
    const data = await apiFetch('/auth/login', {
      method: 'POST',
      token: '',
      body: JSON.stringify({ email, password }),
    });
    return { ...data, modoDemo: false };
  } catch (err) {
    // Si la API respondió con error de negocio/auth (401/429/400), propagamos sin fallback
    if (err instanceof ApiError && err.status !== 404 && err.status < 500) {
      throw err;
    }
    // En producción nunca hay login sin API: el error se propaga y la pantalla lo muestra.
    if (!demoPermitido()) {
      throw err instanceof ApiError ? err : new ApiError(503, 'API_NO_DISPONIBLE', 'No se pudo conectar con el servidor. Inténtalo de nuevo.');
    }
    // Respaldo demo (solo desarrollo o VITE_MODO_DEMO=true) basado en 001_demo.sql cuando el backend no está levantado
    const { USUARIOS_DEMO, DEMO_PASSWORD, crearTokenDemo } = await cargarDemo();
    const usuario = USUARIOS_DEMO.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!usuario || password !== DEMO_PASSWORD) {
      throw new ApiError(401, 'CREDENCIALES_INVALIDAS', 'Correo o contraseña incorrectos.');
    }
    return {
      token: crearTokenDemo(usuario),
      usuario,
      modoDemo: true,
    };
  }
}
