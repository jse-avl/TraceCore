import { ESTADOS } from '@tracecore/shared';

/**
 * Reglas de negocio BR-xx como funciones puras sobre un contexto ya cargado
 * (las distancias vienen de PostGIS en `ctx.geo`; ver contexto.js).
 *
 * Cada regla devuelve `null` si se cumple o un hallazgo:
 *   { regla, tipo: 'INCONSISTENCIA'|'DESVIO'|'RETRASO'|null, severidad, mensaje }
 * `tipo: null` = sin alerta de negocio (BR-15).
 */

const MIN = 60_000;
const idx = (estado) => ESTADOS.indexOf(estado);
const km = (m) => (m / 1000).toLocaleString('es', { maximumFractionDigits: 1 });
const ultimo = (ctx) => ctx.previos.at(-1) ?? null;
const hallazgo = (regla, tipo, mensaje, severidad = tipo === 'DESVIO' ? 'alta' : 'media') => ({ regla, tipo, severidad, mensaje });

/** ¿Es `destino` el siguiente estado válido tras `actual` en esta ruta? (BR-01) */
export function esSiguienteEstado(actual, destino, ruta) {
  const i = idx(actual);
  const j = idx(destino);
  if (j === i + 1) return destino !== 'EN_ADUANA' || ruta.internacional;
  // EN_ADUANA es opcional: se puede pasar de EN_TRANSITO a EN_DISTRIBUCION.
  return actual === 'EN_TRANSITO' && destino === 'EN_DISTRIBUCION';
}

// ───────────────────────── Rechazos ─────────────────────────
// El orden de evaluación NO es el de este archivo: lo fija PRECEDENCIA_REGLAS de @tracecore/shared
// (business-rules.md, «Precedencia y códigos HTTP»). BR-15 va aparte, antes que BR-13.

const lista = [
  function BR15(ctx) {
    if (!ctx.punto) return { regla: 'NO_ENCONTRADO', tipo: null, severidad: 'media', http: 404, mensaje: 'El punto de control no existe' };
    if (!ctx.punto.activo) return { ...hallazgo('BR-15', null, 'El punto de control está inactivo'), http: 403 };
    return null;
  },

  function BR03(ctx) {
    if (ctx.envio.estado === 'ENTREGADO') {
      return hallazgo('BR-03', 'INCONSISTENCIA', 'El envío ya fue ENTREGADO y está cerrado: no admite más eventos');
    }
    return null;
  },

  function BR02(ctx) {
    const { estado, punto_control_id: punto } = ctx.evento;
    const actual = ctx.envio.estado;
    if (idx(estado) > idx(actual)) return null;
    // Excepción: repetir EN_TRANSITO en un punto de control distinto.
    const repiteEnOtroPunto =
      estado === 'EN_TRANSITO' && actual === 'EN_TRANSITO' &&
      !ctx.previos.some((p) => p.estado === 'EN_TRANSITO' && p.punto_control_id === punto);
    if (repiteEnOtroPunto) return null;
    const retroceso = idx(estado) < idx(actual);
    return hallazgo('BR-02', 'INCONSISTENCIA', retroceso
      ? `No se puede retroceder de ${actual} a ${estado}`
      : `El estado ${estado} ya está registrado${estado === 'EN_TRANSITO' ? ' en este punto de control' : ''}`);
  },

  function BR01(ctx) {
    const { estado } = ctx.evento;
    const actual = ctx.envio.estado;
    if (estado === 'EN_TRANSITO' && actual === 'EN_TRANSITO') return null; // ya validado por BR-02
    if (esSiguienteEstado(actual, estado, ctx.ruta)) return null;
    const motivo = estado === 'EN_ADUANA' && !ctx.ruta.internacional ? ' (la ruta es nacional y no pasa por aduana)' : '';
    return hallazgo('BR-01', 'INCONSISTENCIA', `Secuencia inválida: de ${actual} no se puede pasar a ${estado}${motivo}`);
  },

  function BR11(ctx) {
    const { ruta, evento, previos } = ctx;
    const destino = ruta.puntos.find((p) => p.punto_control_id === evento.punto_control_id);
    if (!destino) return hallazgo('BR-11', 'DESVIO', 'El punto de control no pertenece a la ruta del envío');
    const prev = ultimo(ctx) && ruta.puntos.find((p) => p.punto_control_id === ultimo(ctx).punto_control_id);
    if (prev && destino.orden < prev.orden && previos.length) {
      return hallazgo('BR-11', 'DESVIO', `El punto de control (orden ${destino.orden}) va antes del último visitado (orden ${prev.orden})`);
    }
    return null;
  },

  function BR04(ctx) {
    const { evento, ahora, umbrales: u } = ctx;
    if (evento.registrado_en - ahora > u.futuro_max_min * MIN) {
      return hallazgo('BR-04', 'INCONSISTENCIA', `registrado_en está más de ${u.futuro_max_min} min en el futuro`);
    }
    const prev = ultimo(ctx);
    if (prev && evento.registrado_en < prev.registrado_en) {
      return hallazgo('BR-04', 'INCONSISTENCIA', 'registrado_en es anterior al último evento del envío');
    }
    return null;
  },

  function BR05(ctx) {
    const { evento, ahora, umbrales: u } = ctx;
    if (ahora - evento.registrado_en > u.offline_max_h * 60 * MIN) {
      return hallazgo('BR-05', 'INCONSISTENCIA', `El evento llegó con más de ${u.offline_max_h} h de antigüedad`);
    }
    return null;
  },

  function BR10(ctx) {
    const p = ctx.evento.precision_m;
    if (p != null && p > ctx.umbrales.precision_max_m) {
      return hallazgo('BR-10', 'INCONSISTENCIA', `Precisión GPS de ${Math.round(p)} m (máx. ${ctx.umbrales.precision_max_m} m)`);
    }
    return null;
  },

  function BR08(ctx) {
    const radio = ctx.punto.radio_m ?? ctx.umbrales.radio_defecto_m;
    const d = ctx.geo.gps_a_punto_m;
    if (d > radio) {
      const txt = d >= 1000 ? `${km(d)} km` : `${Math.round(d)} m`;
      return hallazgo('BR-08', 'INCONSISTENCIA', `Ubicación a ${txt} del punto de control (máx. ${radio} m)`);
    }
    return null;
  },

  function BR09(ctx) {
    const prev = ultimo(ctx);
    const d = ctx.geo.gps_a_previo_m;
    if (!prev || d == null || d <= ctx.umbrales.velocidad_dist_min_m) return null;
    const horas = Math.max((ctx.evento.registrado_en - prev.registrado_en) / 1000, 1) / 3600;
    const v = d / 1000 / horas;
    if (v > ctx.umbrales.velocidad_max_kmh) {
      return hallazgo('BR-09', 'INCONSISTENCIA', `Velocidad implícita de ${Math.round(v)} km/h (máx. ${ctx.umbrales.velocidad_max_kmh} km/h)`);
    }
    return null;
  },

  function BR14(ctx) {
    const d = ctx.geo.punto_previo_a_punto_m;
    if (d != null && d > ctx.umbrales.distancia_max_m) {
      return hallazgo('BR-14', 'INCONSISTENCIA', `${km(d)} km entre el punto de control previo y el actual (máx. ${km(ctx.umbrales.distancia_max_m)} km)`);
    }
    return null;
  },
];

/** Reglas de rechazo por ID (`BR-xx`) y el chequeo de BR-15 (punto inexistente/inactivo). */
export const rechazosPorId = Object.fromEntries(lista.map((fn) => [fn.name.replace('BR', 'BR-'), fn]));
export const { 'BR-15': reglaPuntoActivo, ...reglasDeEvento } = rechazosPorId;

// ───────────────────────── Avisos (el evento se acepta) ─────────────────────────

const listaAvisos = [
  function BR06(ctx) {
    const { evento, ruta, envio, umbrales: u } = ctx;
    const prev = ultimo(ctx);
    let demoraMin = 0;
    let motivo = '';
    const tramo = ruta.puntos.find((p) => p.punto_control_id === evento.punto_control_id);
    if (prev && tramo && tramo.tiempo_estimado_min > 0 && prev.punto_control_id !== evento.punto_control_id) {
      const real = (evento.registrado_en - prev.registrado_en) / MIN;
      if (real > tramo.tiempo_estimado_min * u.retraso_factor) {
        demoraMin = real - tramo.tiempo_estimado_min;
        motivo = `el tramo tardó ${Math.round(real)} min (estimado ${tramo.tiempo_estimado_min} min × ${u.retraso_factor})`;
      }
    }
    if (envio.eta) {
      const pasada = (evento.registrado_en - envio.eta) / MIN;
      if (pasada > u.retraso_eta_min && pasada > demoraMin) {
        demoraMin = pasada;
        motivo = `la ETA se pasó por ${Math.round(pasada)} min`;
      }
    }
    if (!motivo) return null;
    return hallazgo('BR-06', 'RETRASO', `Retraso: ${motivo}`, demoraMin > u.retraso_alta_min ? 'alta' : 'media');
  },

  function BR12(ctx) {
    const d = ctx.geo.gps_a_trayecto_m;
    if (ctx.evento.estado === 'EN_TRANSITO' && d != null && d > ctx.umbrales.desvio_max_m) {
      return hallazgo('BR-12', 'DESVIO', `El envío está a ${km(d)} km de la línea de la ruta (máx. ${km(ctx.umbrales.desvio_max_m)} km)`);
    }
    return null;
  },
];

export const avisosPorId = Object.fromEntries(listaAvisos.map((fn) => [fn.name.replace('BR', 'BR-'), fn]));
