import { ApiError, apiFetch } from './apiClient.js';
import { ALERTAS_DEMO, ENVIOS_DEMO, RUTAS_DEMO } from '../data/mockData.js';

/** La API no responde (red caída, proxy sin backend o 5xx): se usa el respaldo demo. */
function apiNoDisponible(err) {
  if (!(err instanceof ApiError)) return true;
  return err.status >= 500 || (err.status === 404 && !err.codigo);
}

async function conRespaldo(peticion, respaldo) {
  try {
    return { datos: await peticion(), demo: false };
  } catch (err) {
    if (apiNoDisponible(err)) return { datos: respaldo(), demo: true };
    throw err;
  }
}

const aQuery = (filtros = {}) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(filtros)) if (v !== undefined && v !== null && v !== '') p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
};

// Estado en memoria del modo demo: las acciones del supervisor se reflejan sin API (AC-29).
const alertasDemo = ALERTAS_DEMO.map((a) => ({ ...a }));

export const DEMORAS_DEMO = [
  { punto_control: 'Puerto de Colón (Cristóbal)', codigo: 'COL-CRISTOBAL', demora_min_promedio: 42.5, llegadas: 12 },
  { punto_control: 'Zona Libre de Colón', codigo: 'COL-FZ', demora_min_promedio: 28, llegadas: 11 },
  { punto_control: 'Aduana Tocumen', codigo: 'PTY-ADUANA-TOC', demora_min_promedio: 77.2, llegadas: 8 },
  { punto_control: 'Centro de distribución Panamá Pacífico', codigo: 'PTY-PACIFICO', demora_min_promedio: 18.4, llegadas: 9 },
];

export function resumenDemo() {
  return {
    envios_activos: ENVIOS_DEMO.filter((e) => e.estado !== 'ENTREGADO').length,
    entregas_a_tiempo_pct: 92,
    alertas_abiertas: alertasDemo.filter((a) => a.estado === 'abierta').length,
  };
}

/** GET /dashboards/resumen (AC-28, AC-31) */
export const obtenerResumen = () => conRespaldo(() => apiFetch('/dashboards/resumen'), resumenDemo);

/** GET /dashboards/demoras (AC-28, AC-32) */
export const obtenerDemoras = () => conRespaldo(() => apiFetch('/dashboards/demoras'), () => DEMORAS_DEMO);

/** GET /alertas con filtros estado y tipo. */
export const listarAlertas = (filtros = {}) =>
  conRespaldo(
    () => apiFetch(`/alertas${aQuery(filtros)}`),
    () => alertasDemo.filter((a) => (!filtros.estado || a.estado === filtros.estado) && (!filtros.tipo || a.tipo === filtros.tipo)),
  );

const ORDEN_ESTADO = ['abierta', 'reconocida', 'resuelta'];

/** PATCH /alertas/{id}: reconocer o resolver; no puede retroceder (AC-29). */
export async function actualizarAlerta(id, estado) {
  try {
    return await apiFetch(`/alertas/${id}`, { method: 'PATCH', body: JSON.stringify({ estado }) });
  } catch (err) {
    if (!apiNoDisponible(err)) throw err;
    const a = alertasDemo.find((x) => x.id === id);
    if (!a) throw new ApiError(404, 'NO_ENCONTRADO', 'Alerta no encontrada');
    if (ORDEN_ESTADO.indexOf(estado) <= ORDEN_ESTADO.indexOf(a.estado)) {
      throw new ApiError(409, 'TRANSICION_INVALIDA', 'La alerta no puede retroceder de estado');
    }
    a.estado = estado;
    return { ...a };
  }
}

/** GET /envios (supervisor ve todos) con filtro opcional por estado. */
export const listarEnvios = (filtros = {}) =>
  conRespaldo(
    () => apiFetch(`/envios${aQuery(filtros)}`),
    () => ENVIOS_DEMO.filter((e) => !filtros.estado || e.estado === filtros.estado),
  );

/** GET /rutas */
export const listarRutas = () => conRespaldo(() => apiFetch('/rutas'), () => RUTAS_DEMO);

/** POST /envios: crea el envío; su `codigo` es el contenido del QR (AC-30). */
export async function crearEnvio({ cliente_id, ruta_id, eta }) {
  const cuerpo = { cliente_id, ruta_id, ...(eta ? { eta: new Date(eta).toISOString() } : {}) };
  try {
    return { datos: await apiFetch('/envios', { method: 'POST', body: JSON.stringify(cuerpo) }), demo: false };
  } catch (err) {
    if (!apiNoDisponible(err)) throw err;
    const ruta = RUTAS_DEMO.find((r) => r.id === ruta_id);
    const siguiente = Math.max(0, ...ENVIOS_DEMO.map((e) => Number(e.codigo.slice(3)))) + 1;
    const nuevo = { id: crypto.randomUUID(), codigo: `TC-${String(siguiente).padStart(4, '0')}`, estado: 'CREADO', cliente_id, ruta_id, ruta_nombre: ruta?.nombre, eta: cuerpo.eta ?? null };
    ENVIOS_DEMO.unshift(nuevo);
    return { datos: nuevo, demo: true };
  }
}

/** GET /informes?formato=json para la vista previa (AC-38). */
export const obtenerInforme = (filtros = {}) =>
  conRespaldo(
    () => apiFetch(`/informes${aQuery({ ...filtros, formato: 'json' })}`),
    () => ({
      filtros,
      generado_en: new Date().toISOString(),
      resumen: {
        total_envios: ENVIOS_DEMO.length,
        entregados: ENVIOS_DEMO.filter((e) => e.estado === 'ENTREGADO').length,
        total_alertas: alertasDemo.length,
        por_estado: ENVIOS_DEMO.reduce((acc, e) => ({ ...acc, [e.estado]: (acc[e.estado] ?? 0) + 1 }), {}),
      },
      envios: ENVIOS_DEMO.map((e) => ({ codigo: e.codigo, cliente: 'Cliente Demo', ruta: e.ruta_nombre, estado: e.estado, eta: e.eta, alertas: alertasDemo.filter((a) => a.envio_codigo === e.codigo).length })),
    }),
  );

/** GET /informes?formato=pdf|xlsx → Blob listo para descargar (AC-39, AC-40). Sin API no hay archivo que generar. */
export async function descargarInforme(filtros, formato) {
  try {
    const respuesta = await apiFetch(`/informes${aQuery({ ...filtros, formato })}`);
    return await respuesta.blob();
  } catch (err) {
    if (apiNoDisponible(err)) throw new ApiError(503, 'API_NO_DISPONIBLE', 'La descarga requiere la API en ejecución; en modo demo solo está la vista previa.');
    throw err;
  }
}

export { aQuery };
