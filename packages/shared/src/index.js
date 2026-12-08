import { z } from 'zod';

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
  punto_control_id: z.string().uuid(),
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
  evento: z.object({ id: z.string().uuid(), estado: estadoSchema }).passthrough(),
  avisos: z.array(z.object({ regla: codigoReglaSchema, tipo: tipoAlertaSchema }).passthrough()),
});
