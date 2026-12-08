import { z } from 'zod';

/** Identificadores: z.guid() acepta cualquier 8-4-4-4-12 hex; z.uuid() de zod 4 rechaza los IDs del seed (10000000-…). */
export const ROLES = ['operador', 'supervisor', 'cliente'];

/** Estados de un envío, en orden de la secuencia nominal (ver BR-01). */
export const ESTADOS = [
  'CREADO',
  'RECOLECTADO',
  'EN_TRANSITO',
  'EN_ADUANA',
  'EN_DISTRIBUCION',
  'ENTREGADO',
];

export const TIPOS_ALERTA = ['RETRASO', 'DESVIO', 'INCONSISTENCIA'];
export const SEVERIDADES = ['baja', 'media', 'alta'];

export const rolSchema = z.enum(ROLES);
export const estadoSchema = z.enum(ESTADOS);
export const tipoAlertaSchema = z.enum(TIPOS_ALERTA);

export const ubicacionSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  precision_m: z.number().nonnegative().optional(),
});

/** Cuerpo de POST /envios/{codigo}/eventos. */
export const eventoNuevoSchema = z.object({
  estado: estadoSchema,
  punto_control_id: z.guid(),
  ubicacion: ubicacionSchema,
  registrado_en: z.string().datetime().optional(),
  notas: z.string().max(500).optional(),
});

/** Cuerpo de POST /auth/login. */
export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

/** Verdadero si `destino` es el siguiente estado válido tras `actual` (BR-01). */
export function esTransicionValida(actual, destino) {
  const i = ESTADOS.indexOf(actual);
  const j = ESTADOS.indexOf(destino);
  return i >= 0 && j >= 0 && (j === i + 1 || (actual === 'EN_TRANSITO' && destino === 'EN_DISTRIBUCION'));
}

/** Cuerpo de POST /envios. */
export const envioNuevoSchema = z.object({
  cliente_id: z.guid(),
  ruta_id: z.guid(),
  eta: z.string().datetime({ offset: true }).optional(),
});

/** Cuerpo de POST /rutas: puntos de control en orden de recorrido (BR-07 se valida en la API). */
export const rutaNuevaSchema = z.object({
  nombre: z.string().min(1).max(120),
  internacional: z.boolean().default(false),
  puntos: z
    .array(z.object({ punto_control_id: z.guid(), tiempo_estimado_min: z.number().int().nonnegative().default(0) }))
    .min(2),
});

/** Distancia máxima entre puntos de control consecutivos de una ruta, en metros (BR-07). */
export const BR07_MAX_M = 150_000;

/** Códigos de rechazo/aviso del motor de reglas (ver docs/specs/business-rules.md). */
export const CODIGOS_REGLA = Array.from({ length: 16 }, (_, i) => `BR-${String(i + 1).padStart(2, '0')}`);
export const codigoReglaSchema = z.string().regex(/^BR-\d{2}$/);

/**
 * Orden de evaluación de reglas de evento; la primera que falla rechaza (422).
 * BR-12 y BR-06 no rechazan: solo generan alertas y se evalúan al final.
 */
export const PRECEDENCIA_REGLAS = [
  'BR-13', 'BR-03', 'BR-05', 'BR-04', 'BR-02', 'BR-01', 'BR-11', 'BR-08', 'BR-10', 'BR-14', 'BR-09', 'BR-12', 'BR-06',
];

/** Cuerpo de error de la API. */
export const errorSchema = z.object({
  error: z.object({ codigo: z.string(), mensaje: z.string() }),
});

/** Respuesta 200/201 de POST /envios/{codigo}/eventos. */
export const eventoRespuestaSchema = z.object({
  evento: z.object({ id: z.guid(), estado: estadoSchema }).passthrough(),
  avisos: z.array(z.object({ regla: codigoReglaSchema, tipo: tipoAlertaSchema }).passthrough()),
});

/** Cliente de la lista de GET /clientes (supervisor). */
export const clienteSchema = z.object({ id: z.guid(), nombre: z.string(), email: z.string() });

/** Consulta de GET /dashboards/entregas-por-dia. */
export const entregasPorDiaQuerySchema = z.object({ dias: z.coerce.number().int().min(1).max(90).default(14) });

/** Consulta de GET /dashboards/demoras: rango opcional (fecha o fecha-hora ISO) sobre la hora de llegada; `desde` ≤ `hasta`. */
const fechaIso = z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'fecha inválida');
export const demorasQuerySchema = z
  .object({ desde: fechaIso.optional(), hasta: fechaIso.optional() })
  .refine((q) => !q.desde || !q.hasta || Date.parse(q.desde) <= Date.parse(q.hasta), { message: 'desde no puede ser posterior a hasta' });

/** Fila de GET /dashboards/entregas-por-dia: entregas de un día según cumplieron la ETA. */
export const entregaDiaSchema = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  a_tiempo: z.number().int().nonnegative(),
  tarde: z.number().int().nonnegative(),
});
