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
