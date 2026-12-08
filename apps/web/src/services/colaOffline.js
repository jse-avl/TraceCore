import { ApiError } from './apiClient.js';
import { esRechazoDeNegocio, requiereNuevoLogin } from './operadorService.js';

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
export function encolarEventoOffline(codigo, payload, operadorId = null) {
  const cola = leerColaOffline();
  const registradoEn = payload.registrado_en || new Date().toISOString();
  const item = {
    id: crypto.randomUUID ? crypto.randomUUID() : `offline-${Date.now()}-${cola.length}`,
    codigo: String(codigo).toUpperCase(),
    payload: {
      ...payload,
      registrado_en: registradoEn,
    },
    operador_id: operadorId,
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
 * Sincroniza los eventos pendientes del operador, en orden de `registrado_en`, conservándolo (AC-24).
 * - Solo se marca `sincronizado` con respuesta 2xx del servidor.
 * - Solo un 422 con regla BR-xx es rechazo definitivo.
 * - Red, 5xx, 408, 429 y 401/403 dejan el evento pendiente; 401/403 devuelven `requiereLogin` y detienen el envío.
 * - Los eventos de otro operador (`operador_id` distinto) no se tocan ni se envían con este token.
 * `enviarFn` debe ser estricta (`enviarEventoApi`): nunca puede simular éxito.
 */
export async function sincronizarColaOffline(enviarFn, { operadorId = null } = {}) {
  const cola = leerColaOffline();
  const resultados = new Map();
  let enviados = 0;
  let rechazados = 0;
  let requiereLogin = false;

  const propios = (item) => item.estadoCola === 'pendiente' && (!item.operador_id || !operadorId || item.operador_id === operadorId);
  const pendientes = cola
    .filter(propios)
    .sort((a, b) => Date.parse(a.payload.registrado_en) - Date.parse(b.payload.registrado_en));

  for (const item of pendientes) {
    if (requiereLogin) break;
    try {
      await enviarFn(item.codigo, item.payload);
      enviados += 1;
      resultados.set(item.id, { ...item, estadoCola: 'sincronizado', intentos: item.intentos + 1, errorCodigo: null, errorMensaje: null });
    } catch (err) {
      if (esRechazoDeNegocio(err)) {
        rechazados += 1;
        resultados.set(item.id, { ...item, estadoCola: 'rechazado', intentos: item.intentos + 1, errorCodigo: err.codigo, errorMensaje: err.message });
      } else {
        if (requiereNuevoLogin(err)) requiereLogin = true;
        resultados.set(item.id, { ...item, intentos: item.intentos + 1, errorCodigo: err.codigo || null, errorMensaje: err.message || null });
      }
    }
  }

  const actualizada = cola.map((item) => resultados.get(item.id) ?? item);
  guardarColaOffline(actualizada);
  return { cola: actualizada, enviados, rechazados, requiereLogin };
}
