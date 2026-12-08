import { ApiError } from './apiClient.js';
import { SinConexionError } from './operadorService.js';

const COLA_KEY = 'tracecore_cola_offline';

export function leerColaOffline() {
  try {
    const raw = localStorage.getItem(COLA_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function guardarColaOffline(cola) {
  try {
    localStorage.setItem(COLA_KEY, JSON.stringify(cola));
  } catch {
    // Ignorar error de almacenamiento lleno
  }
}

/**
 * Encola un evento capturado sin conexión preservando exactamente su `registrado_en` (AC-24).
 */
export function encolarEventoOffline(codigo, payload) {
  const cola = leerColaOffline();
  const registradoEn = payload.registrado_en || new Date().toISOString();
  const item = {
    id: crypto.randomUUID ? crypto.randomUUID() : `offline-${Date.now()}-${cola.length}`,
    codigo: String(codigo).toUpperCase(),
    payload: {
      ...payload,
      registrado_en: registradoEn,
    },
    estadoCola: 'pendiente',
    intentos: 0,
    errorCodigo: null,
    errorMensaje: null,
    creadoLocalEn: new Date().toISOString(),
  };
  const nueva = [...cola, item];
  guardarColaOffline(nueva);
  return item;
}

export function eliminarEventoCola(id) {
  const nueva = leerColaOffline().filter((item) => item.id !== id);
  guardarColaOffline(nueva);
  return nueva;
}

export function limpiarSincronizadosCola() {
  const nueva = leerColaOffline().filter((item) => item.estadoCola !== 'sincronizado');
  guardarColaOffline(nueva);
  return nueva;
}

/**
 * Sincroniza todos los eventos pendientes en orden cronológico conservando `registrado_en` (AC-24).
 */
export async function sincronizarColaOffline(enviarFn) {
  const cola = leerColaOffline();
  const actualizada = [];
  let enviados = 0;
  let rechazados = 0;

  for (const item of cola) {
    if (item.estadoCola === 'sincronizado') {
      actualizada.push(item);
      continue;
    }

    try {
      await enviarFn(item.codigo, item.payload);
      enviados += 1;
      actualizada.push({
        ...item,
        estadoCola: 'sincronizado',
        intentos: item.intentos + 1,
        errorCodigo: null,
        errorMensaje: null,
      });
    } catch (err) {
      if (err instanceof SinConexionError) {
        actualizada.push({ ...item, intentos: item.intentos + 1 });
      } else if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        rechazados += 1;
        actualizada.push({
          ...item,
          estadoCola: 'rechazado',
          intentos: item.intentos + 1,
          errorCodigo: err.codigo || `HTTP-${err.status}`,
          errorMensaje: err.message,
        });
      } else {
        actualizada.push({ ...item, intentos: item.intentos + 1 });
      }
    }
  }

  guardarColaOffline(actualizada);
  return { cola: actualizada, enviados, rechazados };
}
