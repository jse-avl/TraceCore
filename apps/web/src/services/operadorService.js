import { ESTADOS, esTransicionValida, eventoNuevoSchema } from '@tracecore/shared';
import { ApiError, apiFetch } from './apiClient.js';
import { cargarDemo, conRespaldo, demoPermitido, EVENTO_DEMO_ACTIVO, esApiNoDisponible } from '../config/modoDemo.js';

export class SinConexionError extends Error {
  constructor(mensaje = 'Sin conexión a la red') {
    super(mensaje);
    this.name = 'SinConexionError';
  }
}

const STORAGE_ENVIOS_DEMO = 'tracecore_demo_envios';
const STORAGE_EVENTOS_DEMO = 'tracecore_demo_eventos';
const STORAGE_FORZAR_OFFLINE = 'tracecore_forzar_offline';

export function estaSinConexion() {
  try {
    if (localStorage.getItem(STORAGE_FORZAR_OFFLINE) === 'true') return true;
  } catch {
    // Ignorar
  }
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export function setForzarOffline(valor) {
  try {
    localStorage.setItem(STORAGE_FORZAR_OFFLINE, valor ? 'true' : 'false');
  } catch {
    // Ignorar
  }
}

export function getForzarOffline() {
  try {
    return localStorage.getItem(STORAGE_FORZAR_OFFLINE) === 'true';
  } catch {
    return false;
  }
}

/**
 * Calcula el siguiente estado nominal sugerido a partir del estado actual (AC-21, BR-01).
 */
export function siguienteEstadoSugerido(estadoActual, internacional = true) {
  if (!estadoActual || estadoActual === 'ENTREGADO') return null;
  if (estadoActual === 'EN_TRANSITO' && !internacional) {
    return 'EN_DISTRIBUCION';
  }
  const idx = ESTADOS.indexOf(estadoActual);
  if (idx < 0 || idx + 1 >= ESTADOS.length) return null;
  return ESTADOS[idx + 1];
}

function leerEstadoDemo({ ENVIOS_DEMO, EVENTOS_DEMO }) {
  try {
    const rawEnvios = localStorage.getItem(STORAGE_ENVIOS_DEMO);
    const rawEventos = localStorage.getItem(STORAGE_EVENTOS_DEMO);
    return {
      envios: rawEnvios ? JSON.parse(rawEnvios) : structuredClone(ENVIOS_DEMO),
      eventos: rawEventos ? JSON.parse(rawEventos) : structuredClone(EVENTOS_DEMO),
    };
  } catch {
    return {
      envios: structuredClone(ENVIOS_DEMO),
      eventos: structuredClone(EVENTOS_DEMO),
    };
  }
}

function guardarEstadoDemo(envios, eventos) {
  try {
    localStorage.setItem(STORAGE_ENVIOS_DEMO, JSON.stringify(envios));
    localStorage.setItem(STORAGE_EVENTOS_DEMO, JSON.stringify(eventos));
  } catch {
    // Ignorar
  }
}

/** Distancia Haversine en metros entre dos coordenadas WGS84. */
export function distanciaMetros(a, b) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Ruta del envío con sus puntos de control en orden, desde GET /rutas (la API ya devuelve lat, lng y radio_m).
 * Sin API solo hay respaldo demo en desarrollo (`conRespaldo`); en producción el error se propaga.
 */
export async function obtenerRutaConPuntos(rutaId) {
  const aRuta = (r) => ({
    id: r.id,
    nombre: r.nombre,
    internacional: r.internacional,
    puntos: [...(r.puntos ?? [])]
      .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0))
      .map((p) => ({ id: p.punto_control_id ?? p.id, codigo: p.codigo, nombre: p.nombre, lat: Number(p.lat), lng: Number(p.lng), radio_m: p.radio_m, activo: p.activo ?? true })),
  });
  const { datos } = await conRespaldo(
    async () => {
      const rutas = await apiFetch('/rutas');
      const ruta = rutas.find((r) => r.id === rutaId);
      if (!ruta) throw new ApiError(404, 'RUTA_NO_ENCONTRADA', 'La ruta del envío no existe.');
      return aRuta(ruta);
    },
    async () => {
      const { RUTAS_DEMO, PUNTOS_CONTROL_DEMO } = await cargarDemo();
      const ruta = RUTAS_DEMO.find((r) => r.id === rutaId) ?? RUTAS_DEMO[0];
      return {
        id: ruta.id,
        nombre: ruta.nombre,
        internacional: ruta.internacional,
        puntos: ruta.puntos.map((id) => PUNTOS_CONTROL_DEMO.find((p) => p.id === id)).filter(Boolean),
      };
    },
  );
  return datos;
}

export async function obtenerEnvio(codigo) {
  const limpio = String(codigo || '').trim().toUpperCase();
  if (!limpio) {
    throw new ApiError(400, 'CODIGO_REQUERIDO', 'Ingresa o escanea un código de envío.');
  }

  try {
    return await apiFetch(`/envios/${encodeURIComponent(limpio)}`);
  } catch (err) {
    // Fuera de desarrollo nunca se inventa un envío: el error se muestra y el operador reintenta.
    if (!demoPermitido() || !esApiNoDisponible(err)) {
      throw err;
    }
    const D = await cargarDemo();
    const { RUTAS_DEMO } = D;
    const { envios } = leerEstadoDemo(D);
    const encontrado = envios.find((e) => e.codigo.toUpperCase() === limpio);
    if (!encontrado) {
      throw new ApiError(404, 'NO_ENCONTRADO', `No se encontró el envío ${limpio}.`);
    }
    const ruta = RUTAS_DEMO.find((r) => r.id === encontrado.ruta_id);
    return {
      ...encontrado,
      ruta_nombre: encontrado.ruta_nombre || ruta?.nombre || 'Ruta logística',
      internacional: encontrado.internacional ?? ruta?.internacional ?? true,
    };
  }
}

async function validarYRegistrarDemo(codigo, payload) {
  const D = await cargarDemo();
  const { RUTAS_DEMO, PUNTOS_CONTROL_DEMO } = D;
  const { envios, eventos } = leerEstadoDemo(D);
  const idx = envios.findIndex((e) => e.codigo.toUpperCase() === codigo.toUpperCase());
  if (idx < 0) {
    throw new ApiError(404, 'NO_ENCONTRADO', `Envío ${codigo} no encontrado.`);
  }
  const envio = envios[idx];
  const historial = eventos[envio.codigo] || [];
  const ruta = RUTAS_DEMO.find((r) => r.id === envio.ruta_id);
  const punto = PUNTOS_CONTROL_DEMO.find((p) => p.id === payload.punto_control_id);

  if (envio.estado === 'ENTREGADO') {
    throw new ApiError(422, 'BR-03', 'El envío ya fue entregado y está cerrado.');
  }

  if (payload.ubicacion.precision_m != null && payload.ubicacion.precision_m > 100) {
    throw new ApiError(
      422,
      'BR-10',
      `Precisión GPS de ${Math.round(payload.ubicacion.precision_m)} m (máx. 100 m).`,
    );
  }

  if (!punto || !punto.activo) {
    throw new ApiError(422, 'BR-15', 'El punto de control no existe o está inactivo.');
  }

  if (ruta && !ruta.puntos.includes(punto.id)) {
    throw new ApiError(422, 'BR-11', `${punto.nombre} no pertenece a la ruta asignada.`);
  }

  const ultimo = historial[historial.length - 1];
  const regMs = payload.registrado_en ? Date.parse(payload.registrado_en) : Date.now();
  if (regMs - Date.now() > 2 * 60_000) {
    throw new ApiError(422, 'BR-04', 'La marca de tiempo está más de 2 min en el futuro.');
  }
  if (Date.now() - regMs > 24 * 3600_000) {
    throw new ApiError(422, 'BR-05', 'El evento sin conexión supera las 24 horas.');
  }

  // Idempotencia (BR-13)
  if (
    ultimo &&
    ultimo.estado === payload.estado &&
    ultimo.punto_control_id === payload.punto_control_id &&
    Math.abs(regMs - Date.parse(ultimo.registrado_en)) < 60_000
  ) {
    return { evento: ultimo, avisos: [], idempotente: true };
  }

  const repiteTransitoOtroPunto =
    envio.estado === 'EN_TRANSITO' &&
    payload.estado === 'EN_TRANSITO' &&
    ultimo?.punto_control_id !== payload.punto_control_id;

  if (!repiteTransitoOtroPunto && !esTransicionValida(envio.estado, payload.estado)) {
    const ordenActual = ESTADOS.indexOf(envio.estado);
    const ordenDestino = ESTADOS.indexOf(payload.estado);
    if (ordenDestino <= ordenActual) {
      throw new ApiError(422, 'BR-02', `No se puede repetir ni retroceder desde ${envio.estado}.`);
    }
    throw new ApiError(422, 'BR-01', `No se puede pasar de ${envio.estado} a ${payload.estado}.`);
  }

  const dist = distanciaMetros(payload.ubicacion, punto);
  if (dist > punto.radio_m) {
    const distKm = (dist / 1000).toFixed(2).replace('.', ',');
    throw new ApiError(
      422,
      'BR-08',
      `Ubicación a ${distKm} km de ${punto.nombre} (máx. ${punto.radio_m} m).`,
    );
  }

  const nuevoEvento = {
    id: crypto.randomUUID ? crypto.randomUUID() : `evt-${Date.now()}`,
    estado: payload.estado,
    punto_control_id: punto.id,
    punto_control_nombre: punto.nombre,
    ubicacion: payload.ubicacion,
    registrado_en: payload.registrado_en || new Date().toISOString(),
    notas: payload.notas,
  };

  envio.estado = payload.estado;
  eventos[envio.codigo] = [...historial, nuevoEvento];
  guardarEstadoDemo(envios, eventos);

  return { evento: nuevoEvento, avisos: [] };
}

/**
 * ¿El fallo es transitorio y el evento debe conservarse en la cola offline como pendiente (AC-24)?
 * Red caída, 5xx, 408, 429 y 401/403 (sesión vencida: hay que volver a iniciar sesión, el evento no se pierde).
 * Solo un 422 con regla BR-xx es un rechazo de negocio definitivo.
 */
export function esErrorReintentable(err) {
  if (err instanceof SinConexionError) return true;
  if (!(err instanceof ApiError)) return true;
  return err.status >= 500 || [401, 403, 408, 429].includes(err.status);
}

/** 401/403: el token venció o no es válido; el operador debe iniciar sesión de nuevo. */
export const requiereNuevoLogin = (err) => err instanceof ApiError && (err.status === 401 || err.status === 403);

/** Rechazo de negocio definitivo: 422 con código BR-xx (AC-23, AC-24). */
export const esRechazoDeNegocio = (err) => err instanceof ApiError && err.status === 422 && /^BR-\d+/.test(err.codigo || '');

/**
 * Envía el evento al servidor. Éxito solo con respuesta 2xx de la API; nunca simula (usado también por la cola).
 * Un fallo de red se convierte en SinConexionError.
 */
export async function enviarEventoApi(codigo, payload) {
  try {
    return await apiFetch(`/envios/${encodeURIComponent(codigo)}/eventos`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new SinConexionError('No se pudo contactar con el servidor');
  }
}

/**
 * Registra un evento. No responde éxito sin haberlo enviado: ante red o 5xx lanza un error reintentable
 * (la pantalla lo encola) y solo en desarrollo (VITE_MODO_DEMO) usa el simulador local.
 */
export async function registrarEventoEnvio(codigo, payload) {
  const validado = eventoNuevoSchema.safeParse(payload);
  if (!validado.success) {
    throw new ApiError(400, 'DATOS_INVALIDOS', 'Verifica los campos del evento antes de enviar.');
  }

  if (estaSinConexion()) {
    throw new SinConexionError();
  }

  try {
    return await enviarEventoApi(codigo, validado.data);
  } catch (err) {
    const apiCaida = err instanceof SinConexionError || esApiNoDisponible(err);
    if (apiCaida && demoPermitido()) {
      // Registro SIMULADO (no llegó a la API): aviso visible en la pantalla y en la barra superior.
      const simulado = await validarYRegistrarDemo(codigo, validado.data);
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENTO_DEMO_ACTIVO));
      return { ...simulado, simulado: true };
    }
    throw err;
  }
}
