/**
 * Lógica pura de seguimiento de un envío (AC-25, AC-26, AC-27, AC-63).
 * Se mantiene sin dependencias de React ni de red para poder probarla de forma aislada.
 */

const porFecha = (a, b) => new Date(a.registrado_en) - new Date(b.registrado_en);

/** Une eventos descartando duplicados por `id` (AC-63) y los deja en orden cronológico. */
export function fusionarEventos(actuales, nuevos) {
  const porId = new Map();
  for (const e of [...actuales, ...nuevos]) {
    if (e?.id && !porId.has(e.id)) porId.set(e.id, e);
  }
  return [...porId.values()].sort(porFecha);
}

/** `recibido_en` más reciente visto: se usa como `?desde=` al reconectar (AC-63). */
export function ultimoRecibidoEn(eventos) {
  let max = null;
  for (const e of eventos) {
    if (e.recibido_en && (!max || new Date(e.recibido_en) > new Date(max))) max = e.recibido_en;
  }
  return max;
}

/** Índice id → nombre de los puntos de control presentes en el GeoJSON de rastreo. */
export function nombresPuntos(geojson) {
  const mapa = {};
  for (const f of geojson?.features ?? []) {
    if (f.properties?.tipo === 'punto_control') mapa[f.properties.id] = f.properties.nombre;
  }
  return mapa;
}

/** Entradas de la línea de tiempo (estado, punto de control y hora) en orden cronológico (AC-26). */
export function construirLineaTiempo(eventos, nombres = {}) {
  return [...eventos].sort(porFecha).map((e, i, todos) => ({
    id: e.id,
    estado: e.estado,
    punto: e.punto_control?.nombre ?? e.punto_control_nombre ?? nombres[e.punto_control_id] ?? 'Punto de control',
    hora: e.registrado_en,
    notas: e.notas || null,
    actual: i === todos.length - 1,
  }));
}

/**
 * Aplica un evento nuevo al GeoJSON de rastreo sin volver a pedirlo (AC-27):
 * agrega el evento, mueve la posición actual y marca el punto como visitado.
 */
export function aplicarEventoAGeoJSON(geojson, evento) {
  if (!geojson || !evento?.ubicacion) return geojson;
  const yaExiste = geojson.features.some((f) => f.properties?.tipo === 'evento' && f.properties.id === evento.id);
  if (yaExiste) return geojson;

  const coords = [evento.ubicacion.lng, evento.ubicacion.lat];
  const sinPosicion = geojson.features
    .filter((f) => f.properties?.tipo !== 'posicion_actual')
    .map((f) =>
      f.properties?.tipo === 'punto_control' && f.properties.id === evento.punto_control_id
        ? { ...f, properties: { ...f.properties, visitado: true } }
        : f,
    );
  const featureEvento = {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: coords },
    properties: {
      tipo: 'evento',
      id: evento.id,
      estado: evento.estado,
      registrado_en: evento.registrado_en,
      punto_control: evento.punto_control ?? null,
      precision_m: evento.ubicacion.precision_m ?? null,
    },
  };
  const posicion = {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: coords },
    properties: { tipo: 'posicion_actual', estado: evento.estado, registrado_en: evento.registrado_en, evento_id: evento.id },
  };
  return {
    ...geojson,
    properties: { ...geojson.properties, envio: { ...geojson.properties?.envio, estado: evento.estado } },
    features: [...sinPosicion, featureEvento, posicion],
  };
}

/** Separa las capas del GeoJSON por tipo para dibujarlas en el mapa. */
export function separarCapas(geojson) {
  const capas = { ruta: null, puntos: [], eventos: [], posicion: null };
  for (const f of geojson?.features ?? []) {
    const tipo = f.properties?.tipo;
    if (tipo === 'ruta') capas.ruta = f;
    else if (tipo === 'punto_control') capas.puntos.push(f);
    else if (tipo === 'evento') capas.eventos.push(f);
    else if (tipo === 'posicion_actual') capas.posicion = f;
  }
  capas.puntos.sort((a, b) => (a.properties.orden ?? 0) - (b.properties.orden ?? 0));
  return capas;
}
