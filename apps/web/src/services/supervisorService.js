import { ApiError, apiFetch } from './apiClient.js';
import { cargarDemo, conRespaldo, esApiNoDisponible } from '../config/modoDemo.js';

const aQuery = (filtros = {}) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(filtros)) if (v !== undefined && v !== null && v !== '') p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
};

// Datos de demostración: SOLO lectura y SOLO en desarrollo (`conRespaldo`), cargados de forma perezosa
// (`cargarDemo`) para que no entren al bundle de producción. Las escrituras nunca los usan.

export const DEMORAS_DEMO = [
  { punto_control: 'Puerto de Colón (Cristóbal)', codigo: 'COL-CRISTOBAL', demora_min_promedio: 42.5, llegadas: 12 },
  { punto_control: 'Zona Libre de Colón', codigo: 'COL-FZ', demora_min_promedio: 28, llegadas: 11 },
  { punto_control: 'Aduana Tocumen', codigo: 'PTY-ADUANA-TOC', demora_min_promedio: 77.2, llegadas: 8 },
  { punto_control: 'Centro de distribución Panamá Pacífico', codigo: 'PTY-PACIFICO', demora_min_promedio: 18.4, llegadas: 9 },
];

export async function resumenDemo() {
  const { ENVIOS_DEMO, ALERTAS_DEMO } = await cargarDemo();
  return {
    envios_activos: ENVIOS_DEMO.filter((e) => e.estado !== 'ENTREGADO').length,
    entregas_a_tiempo_pct: 92,
    alertas_abiertas: ALERTAS_DEMO.filter((a) => a.estado === 'abierta').length,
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
    async () => (await cargarDemo()).ALERTAS_DEMO.filter((a) => (!filtros.estado || a.estado === filtros.estado) && (!filtros.tipo || a.tipo === filtros.tipo)),
  );

/** PATCH /alertas/{id}: reconocer o resolver; no puede retroceder (AC-29). Si la API falla, falla: no se simula. */
export function actualizarAlerta(id, estado) {
  return apiFetch(`/alertas/${id}`, { method: 'PATCH', body: JSON.stringify({ estado }) });
}

/** GET /envios (supervisor ve todos) con filtro opcional por estado. */
export const listarEnvios = (filtros = {}) =>
  conRespaldo(
    () => apiFetch(`/envios${aQuery(filtros)}`),
    async () => (await cargarDemo()).ENVIOS_DEMO.filter((e) => !filtros.estado || e.estado === filtros.estado),
  );

/** GET /rutas */
export const listarRutas = () => conRespaldo(() => apiFetch('/rutas'), async () => (await cargarDemo()).RUTAS_DEMO);

/** POST /envios: crea el envío; su `codigo` es el contenido del QR (AC-30). Si la API falla, falla: nunca se inventa un código. */
export function crearEnvio({ cliente_id, ruta_id, eta }) {
  const cuerpo = { cliente_id, ruta_id, ...(eta ? { eta: new Date(eta).toISOString() } : {}) };
  return apiFetch('/envios', { method: 'POST', body: JSON.stringify(cuerpo) });
}

/** GET /clientes: clientes activos para elegirlos por nombre. */
export const listarClientes = () =>
  conRespaldo(
    () => apiFetch('/clientes'),
    async () => (await cargarDemo()).USUARIOS_DEMO.filter((u) => u.rol === 'cliente'),
  );

const entregasDemo = () =>
  Array.from({ length: 7 }, (_, i) => {
    const f = new Date(Date.now() - (6 - i) * 86400_000);
    return { fecha: f.toISOString().slice(0, 10), a_tiempo: (i * 2) % 5, tarde: i % 3 === 0 ? 1 : 0 };
  });

/** GET /dashboards/entregas-por-dia?dias=N (a tiempo vs tarde por día). */
export const obtenerEntregasPorDia = (dias = 14) =>
  conRespaldo(() => apiFetch(`/dashboards/entregas-por-dia?dias=${dias}`), entregasDemo);

/** GET /informes?formato=json para la vista previa (AC-38). */
export const obtenerInforme = (filtros = {}) =>
  conRespaldo(
    () => apiFetch(`/informes${aQuery({ ...filtros, formato: 'json' })}`),
    async () => {
      const { ENVIOS_DEMO, ALERTAS_DEMO: alertasDemo } = await cargarDemo();
      return {
      filtros,
      generado_en: new Date().toISOString(),
      resumen: {
        total_envios: ENVIOS_DEMO.length,
        entregados: ENVIOS_DEMO.filter((e) => e.estado === 'ENTREGADO').length,
        total_alertas: alertasDemo.length,
        por_estado: ENVIOS_DEMO.reduce((acc, e) => ({ ...acc, [e.estado]: (acc[e.estado] ?? 0) + 1 }), {}),
      },
      envios: ENVIOS_DEMO.map((e) => ({ codigo: e.codigo, cliente: 'Cliente Demo', ruta: e.ruta_nombre, estado: e.estado, eta: e.eta, alertas: alertasDemo.filter((a) => a.envio_codigo === e.codigo).length })),
      };
    },
  );

/** GET /informes?formato=pdf|xlsx → Blob listo para descargar (AC-39, AC-40). Sin API no hay archivo que generar. */
export async function descargarInforme(filtros, formato) {
  try {
    const respuesta = await apiFetch(`/informes${aQuery({ ...filtros, formato })}`);
    return await respuesta.blob();
  } catch (err) {
    if (esApiNoDisponible(err)) throw new ApiError(503, 'API_NO_DISPONIBLE', 'La descarga requiere la API en ejecución; en modo demo solo está la vista previa.');
    throw err;
  }
}

export { aQuery };
