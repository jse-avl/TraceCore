import { USUARIOS_DEMO, crearTokenDemo } from '../data/mockData.js';

const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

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
    // Respaldo demo basado en 001_demo.sql cuando el backend no está levantado
    const usuario = USUARIOS_DEMO.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!usuario || password !== 'tracecore123') {
      throw new ApiError(401, 'CREDENCIALES_INVALIDAS', 'Correo o contraseña incorrectos.');
    }
    return {
      token: crearTokenDemo(usuario),
      usuario,
      modoDemo: true,
    };
  }
}
