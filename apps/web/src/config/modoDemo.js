import { useEffect, useState } from 'react';

/**
 * Política del modo demostración (calidad en #26, #35, #36, #37).
 * El respaldo con datos ficticios solo existe en desarrollo o con VITE_MODO_DEMO=true.
 * En producción nunca se inventan datos ni se acepta un login sin API: se muestra el error y se permite reintentar.
 * Se lee en cada llamada (no al importar) para poder probar ambos modos.
 */
/* global __DEMO_BUILD__ */
export function demoPermitido() {
  return Boolean(import.meta.env.DEV) || import.meta.env.VITE_MODO_DEMO === 'true';
}

export const EVENTO_DEMO_ACTIVO = 'tracecore:demo-activo';

/** ¿El error indica que la API no está disponible (red, 5xx o 404 sin cuerpo de la API)? */
export function esApiNoDisponible(err) {
  if (!err || err.name !== 'ApiError') return true;
  return err.status >= 500 || (err.status === 404 && !err.codigo);
}

/**
 * Ejecuta `peticion`; si la API no está disponible usa `respaldo` SOLO cuando el modo demo está permitido.
 * En producción relanza el error para que la pantalla muestre "no se pudo cargar" con reintento.
 * Solo para lecturas: las escrituras nunca deben usar respaldo.
 */
export async function conRespaldo(peticion, respaldo) {
  try {
    return { datos: await peticion(), demo: false };
  } catch (err) {
    if (demoPermitido() && esApiNoDisponible(err)) {
      // Aviso visible global (AppShell): se están mostrando datos ficticios.
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENTO_DEMO_ACTIVO));
      return { datos: await respaldo(), demo: true };
    }
    throw err;
  }
}

/**
 * Carga perezosa de los datos y credenciales demo. `__DEMO_BUILD__` es false en el build de producción:
 * Vite elimina esta rama y `data/mockData.js` no entra al bundle (verificado con grep en dist).
 */
export function cargarDemo() {
  return __DEMO_BUILD__ ? import('../data/mockData.js') : Promise.reject(new Error('El modo demostración no está incluido en este build.'));
}

/** Hook: devuelve el módulo de datos demo (o null en producción / mientras carga). */
export function useDemo() {
  const [modulo, setModulo] = useState(null);
  useEffect(() => {
    if (!demoPermitido()) return undefined;
    let activo = true;
    cargarDemo().then((m) => activo && setModulo(m)).catch(() => {});
    return () => {
      activo = false;
    };
  }, []);
  return modulo;
}
