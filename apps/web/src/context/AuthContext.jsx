import { createContext, useCallback, useEffect, useContext, useMemo, useState } from 'react';
import { EVENTO_SESION_EXPIRADA, loginRequest } from '../services/apiClient.js';
import { demoPermitido } from '../config/modoDemo.js';

const TOKEN_KEY = 'tracecore_token';
const DEMO_KEY = 'tracecore_modo_demo';
const USUARIO_KEY = 'tracecore_usuario';

const AuthContext = createContext(null);

export function decodificarJwt(token) {
  if (!token || typeof token !== 'string') return null;
  const partes = token.split('.');
  if (partes.length !== 3) return null;
  try {
    const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => `%${(`00${c.charCodeAt(0).toString(16)}`).slice(-2)}`)
        .join(''),
    );
    const payload = JSON.parse(json);
    if (payload.exp && payload.exp * 1000 <= Date.now()) {
      return null;
    }
    if (!payload.rol || !payload.sub) return null;
    return payload;
  } catch {
    return null;
  }
}

function leerUsuarioGuardado() {
  try {
    return JSON.parse(localStorage.getItem(USUARIO_KEY) ?? 'null');
  } catch {
    return null;
  }
}

function leerSesionInicial() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const payload = decodificarJwt(token);
    if (!payload) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(DEMO_KEY);
      localStorage.removeItem(USUARIO_KEY);
      return { token: null, usuario: null, modoDemo: false };
    }
    const modoDemo = localStorage.getItem(DEMO_KEY) === 'true' || token.endsWith('.demo');
    // Un token de demostración no está firmado: fuera de desarrollo no se acepta.
    if (modoDemo && !demoPermitido()) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(DEMO_KEY);
      return { token: null, usuario: null, modoDemo: false };
    }
    // El JWT no lleva el nombre: se recupera del usuario guardado en el login (solo si es el mismo del token).
    const guardado = leerUsuarioGuardado();
    const mismo = guardado && guardado.id === payload.sub ? guardado : null;
    return {
      token,
      modoDemo,
      usuario: {
        id: payload.sub,
        rol: payload.rol,
        nombre: payload.nombre || mismo?.nombre || payload.email || mismo?.email || 'Usuario',
        email: payload.email || mismo?.email || '',
      },
    };
  } catch {
    return { token: null, usuario: null, modoDemo: false };
  }
}

export function AuthProvider({ children, initialSession = null }) {
  const [sesion, setSesion] = useState(() => initialSession ?? leerSesionInicial());

  const iniciarSesion = useCallback(async (email, password) => {
    const { token, usuario, modoDemo } = await loginRequest(email, password);
    try {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(DEMO_KEY, modoDemo ? 'true' : 'false');
      localStorage.setItem(USUARIO_KEY, JSON.stringify(usuario));
    } catch {
      // Sin almacenamiento persistente disponible
    }
    setSesion({ token, usuario, modoDemo: Boolean(modoDemo) });
    return usuario;
  }, []);

  const cerrarSesion = useCallback(() => {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(DEMO_KEY);
      localStorage.removeItem(USUARIO_KEY);
    } catch {
      // Ignorar
    }
    setSesion({ token: null, usuario: null, modoDemo: false });
  }, []);

  // Un 401 de la API (token vencido) cierra la sesión y devuelve al login.
  useEffect(() => {
    window.addEventListener(EVENTO_SESION_EXPIRADA, cerrarSesion);
    return () => window.removeEventListener(EVENTO_SESION_EXPIRADA, cerrarSesion);
  }, [cerrarSesion]);

  const value = useMemo(
    () => ({
      token: sesion.token,
      usuario: sesion.usuario,
      modoDemo: sesion.modoDemo,
      autenticado: Boolean(sesion.token && sesion.usuario),
      iniciarSesion,
      cerrarSesion,
    }),
    [sesion, iniciarSesion, cerrarSesion],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
