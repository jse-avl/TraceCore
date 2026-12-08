import { z } from 'zod';
import { ApiError } from './api.js';

const ESTADOS_ALERTA = ['abierta', 'reconocida', 'resuelta'];
const TIPOS_ALERTA = ['RETRASO', 'DESVIO', 'INCONSISTENCIA'];
const fecha = z.string().date();

/** Definiciones de herramientas: nombre, descripción, esquema de entrada y manejador(api, args). */
export const TOOLS = [
  {
    name: 'consultar_envio',
    description: 'Consulta el estado, la ETA y el historial de un envío por su código (por ejemplo TC-0001).',
    inputSchema: { codigo: z.string().min(1).max(40).describe('Código del envío (contenido del QR)') },
    async handler(api, { codigo }) {
      const c = encodeURIComponent(codigo);
      const [envio, historial] = await Promise.all([
        api.request(`/envios/${c}`),
        api.request(`/envios/${c}/historial`),
      ]);
      return { codigo: envio.codigo, estado: envio.estado, eta: envio.eta ?? null, historial };
    },
  },
  {
    name: 'listar_alertas',
    description: 'Lista alertas, opcionalmente filtradas por estado, tipo o envío.',
    inputSchema: {
      estado: z.enum(ESTADOS_ALERTA).optional(),
      tipo: z.enum(TIPOS_ALERTA).optional(),
      envio: z.string().max(40).optional().describe('Código del envío'),
    },
    async handler(api, { estado, tipo, envio }) {
      const alertas = await api.request('/alertas', { query: { estado, tipo, envio } });
      return { total: Array.isArray(alertas) ? alertas.length : 0, alertas };
    },
  },
  {
    name: 'generar_informe',
    description: 'Genera un informe por rango de fechas, ruta o cliente. Devuelve el resumen y los enlaces de descarga PDF y Excel.',
    inputSchema: {
      desde: fecha.optional(),
      hasta: fecha.optional(),
      ruta: z.string().uuid().optional(),
      cliente: z.string().uuid().optional(),
    },
    async handler(api, filtros, { apiUrl }) {
      const informe = await api.request('/informes', { query: { ...filtros, formato: 'json' } });
      const qs = new URLSearchParams(Object.entries(filtros).filter(([, v]) => v));
      const enlace = (formato) => `${apiUrl}/informes?${new URLSearchParams([...qs, ['formato', formato]])}`;
      return {
        resumen: informe.resumen,
        filtros: informe.filtros,
        descargas: { pdf: enlace('pdf'), xlsx: enlace('xlsx') },
        nota: 'Las descargas requieren el JWT de supervisor en la cabecera Authorization.',
      };
    },
  },
];

/** Convierte el resultado o el error en respuesta MCP sin exponer secretos (AC-66). */
export async function ejecutar(tool, api, args, config) {
  try {
    const datos = await tool.handler(api, args, config);
    return { content: [{ type: 'text', text: JSON.stringify(datos, null, 2) }] };
  } catch (err) {
    const mensaje = err instanceof ApiError
      ? `Error de la API (${err.status}${err.codigo ? ` ${err.codigo}` : ''}): ${err.message}`
      : String(err.message ?? err);
    return { isError: true, content: [{ type: 'text', text: ocultar(mensaje, config?.token) }] };
  }
}

export function ocultar(texto, token) {
  return token ? texto.split(token).join('***') : texto;
}
