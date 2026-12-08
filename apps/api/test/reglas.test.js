import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluar } from '../src/reglas/motor.js';
import { PRECEDENCIA_REGLAS } from '@tracecore/shared';
import { esSiguienteEstado, reglasDeEvento, avisosPorId } from '../src/reglas/reglas.js';

const MIN = 60_000;
const AHORA = new Date('2026-12-08T12:00:00Z');
const P1 = 'p1', P2 = 'p2', P3 = 'p3', FUERA = 'fuera';
const hace = (min) => new Date(AHORA.getTime() - min * MIN);

/** Contexto base: envío RECOLECTADO en P1, evento EN_TRANSITO válido en P2 (60 km/h, GPS exacto). */
function ctx(cambios = {}) {
  const base = {
    ahora: AHORA,
    envio: { estado: 'RECOLECTADO', eta: null },
    ruta: {
      internacional: false,
      puntos: [
        { punto_control_id: P1, orden: 1, tiempo_estimado_min: 0 },
        { punto_control_id: P2, orden: 2, tiempo_estimado_min: 60 },
        { punto_control_id: P3, orden: 3, tiempo_estimado_min: 60 },
      ],
    },
    punto: { id: P2, activo: true, radio_m: 200 },
    evento: { estado: 'EN_TRANSITO', punto_control_id: P2, registrado_en: AHORA, precision_m: 10 },
    previos: [{ id: 'e1', estado: 'RECOLECTADO', punto_control_id: P1, registrado_en: hace(30), recibido_en: hace(30) }],
    geo: { gps_a_punto_m: 20, gps_a_trayecto_m: 100, gps_a_previo_m: 30_000, punto_previo_a_punto_m: 30_000 },
  };
  const c = { ...base };
  for (const [k, v] of Object.entries(cambios)) c[k] = v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date) ? { ...base[k], ...v } : v;
  return c;
}
const rechazo = (c) => { const r = evaluar(c); assert.equal(r.resultado, 'rechazado', JSON.stringify(r)); return r.rechazo; };
const acepta = (c) => { const r = evaluar(c); assert.equal(r.resultado, 'aceptado', JSON.stringify(r)); return r.avisos; };

test('el contexto base es válido (sin rechazos ni avisos)', () => {
  assert.deepEqual(acepta(ctx()), []);
});

// ───────── BR-01 ─────────
test('AC-10 BR-01: CREADO → ENTREGADO se rechaza con INCONSISTENCIA', () => {
  const r = rechazo(ctx({ envio: { estado: 'CREADO' }, previos: [], evento: { estado: 'ENTREGADO' } }));
  assert.equal(r.regla, 'BR-01');
  assert.equal(r.tipo, 'INCONSISTENCIA');
});
test('AC-10 BR-01: el siguiente estado se acepta; saltarse uno se rechaza', () => {
  acepta(ctx({ envio: { estado: 'CREADO' }, previos: [], evento: { estado: 'RECOLECTADO', punto_control_id: P1 }, punto: { id: P1 } }));
  assert.equal(rechazo(ctx({ evento: { estado: 'EN_DISTRIBUCION' } })).regla, 'BR-01');
});
test('AC-10 BR-01: EN_ADUANA se puede omitir (EN_TRANSITO → EN_DISTRIBUCION)', () => {
  const c = ctx({ envio: { estado: 'EN_TRANSITO' }, evento: { estado: 'EN_DISTRIBUCION' } });
  acepta(c);
  acepta({ ...c, ruta: { ...c.ruta, internacional: true } });
});
test('AC-10 BR-01: EN_ADUANA solo existe en rutas internacionales', () => {
  const c = ctx({ envio: { estado: 'EN_TRANSITO' }, evento: { estado: 'EN_ADUANA' } });
  assert.equal(rechazo(c).regla, 'BR-01');
  acepta({ ...c, ruta: { ...c.ruta, internacional: true } });
});
test('esSiguienteEstado respeta la secuencia nominal', () => {
  assert.equal(esSiguienteEstado('EN_ADUANA', 'EN_DISTRIBUCION', { internacional: true }), true);
  assert.equal(esSiguienteEstado('EN_DISTRIBUCION', 'ENTREGADO', { internacional: false }), true);
  assert.equal(esSiguienteEstado('CREADO', 'EN_TRANSITO', { internacional: false }), false);
});

// ───────── BR-02 ─────────
test('AC-57 BR-02: retroceso de estado', () => {
  const r = rechazo(ctx({ envio: { estado: 'EN_TRANSITO' }, evento: { estado: 'RECOLECTADO' } }));
  assert.equal(r.regla, 'BR-02');
  assert.equal(r.tipo, 'INCONSISTENCIA');
});
test('AC-57 BR-02: repetir EN_TRANSITO en el mismo punto (pasados 60 s) se rechaza', () => {
  const previos = [{ id: 'e2', estado: 'EN_TRANSITO', punto_control_id: P2, registrado_en: hace(10), recibido_en: hace(10) }];
  assert.equal(rechazo(ctx({ envio: { estado: 'EN_TRANSITO' }, previos })).regla, 'BR-02');
});
test('AC-57 BR-02: repetir EN_TRANSITO en otro punto de control se acepta', () => {
  const previos = [{ id: 'e2', estado: 'EN_TRANSITO', punto_control_id: P1, registrado_en: hace(40), recibido_en: hace(40) }];
  acepta(ctx({ envio: { estado: 'EN_TRANSITO' }, previos }));
});
test('AC-57 BR-02: repetir un estado distinto de EN_TRANSITO se rechaza aunque cambie el punto', () => {
  assert.equal(rechazo(ctx({ evento: { estado: 'RECOLECTADO', punto_control_id: P2 } })).regla, 'BR-02');
});

// ───────── BR-03 ─────────
test('AC-58 BR-03: un envío ENTREGADO está cerrado', () => {
  for (const estado of ['ENTREGADO', 'EN_TRANSITO', 'CREADO']) {
    const r = rechazo(ctx({ envio: { estado: 'ENTREGADO' }, evento: { estado } }));
    assert.equal(r.regla, 'BR-03');
    assert.equal(r.tipo, 'INCONSISTENCIA');
  }
});

// ───────── BR-04 y BR-05 ─────────
test('AC-11 BR-04: 10 min en el futuro se rechaza; el límite de 2 min se acepta', () => {
  assert.equal(rechazo(ctx({ evento: { registrado_en: new Date(AHORA.getTime() + 10 * MIN) } })).regla, 'BR-04');
  acepta(ctx({ evento: { registrado_en: new Date(AHORA.getTime() + 2 * MIN) } }));
  assert.equal(rechazo(ctx({ evento: { registrado_en: new Date(AHORA.getTime() + 2 * MIN + 1000) } })).regla, 'BR-04');
});
test('AC-11 BR-04: anterior al último evento del envío', () => {
  assert.equal(rechazo(ctx({ evento: { registrado_en: hace(31) } })).regla, 'BR-04');
  acepta(ctx({ evento: { registrado_en: hace(30) }, geo: { gps_a_previo_m: 100 } })); // mismo instante que el último: se acepta
});
test('AC-11 BR-05: más de 24 h de antigüedad se rechaza; 24 h exactas se acepta', () => {
  const sinPrevios = { previos: [], envio: { estado: 'CREADO' }, evento: { estado: 'RECOLECTADO', punto_control_id: P1 }, punto: { id: P1 } };
  assert.equal(rechazo(ctx({ ...sinPrevios, evento: { ...sinPrevios.evento, registrado_en: new Date(AHORA.getTime() - 24 * 60 * MIN - 1000) } })).regla, 'BR-05');
  acepta(ctx({ ...sinPrevios, evento: { ...sinPrevios.evento, registrado_en: new Date(AHORA.getTime() - 24 * 60 * MIN) } }));
});
test('AC-59 BR-04/BR-05 crean alerta INCONSISTENCIA', () => {
  const futuro = rechazo(ctx({ evento: { registrado_en: new Date(AHORA.getTime() + 10 * MIN) } }));
  const viejo = rechazo(ctx({ previos: [], envio: { estado: 'CREADO' }, evento: { estado: 'RECOLECTADO', punto_control_id: P1, registrado_en: hace(25 * 60) }, punto: { id: P1 } }));
  assert.equal(futuro.tipo, 'INCONSISTENCIA');
  assert.equal(viejo.tipo, 'INCONSISTENCIA');
  assert.equal(viejo.regla, 'BR-05');
});

// ───────── BR-06 ─────────
test('AC-15 BR-06: tramo > estimado × 1,5 acepta con alerta RETRASO', () => {
  const previos = [{ id: 'e1', estado: 'RECOLECTADO', punto_control_id: P1, registrado_en: hace(91), recibido_en: hace(91) }];
  const [a] = acepta(ctx({ previos, geo: { gps_a_previo_m: 30_000 } }));
  assert.equal(a.regla, 'BR-06');
  assert.equal(a.tipo, 'RETRASO');
  assert.equal(a.severidad, 'media');
});
test('AC-15 BR-06: exactamente estimado × 1,5 no es retraso', () => {
  const previos = [{ id: 'e1', estado: 'RECOLECTADO', punto_control_id: P1, registrado_en: hace(90), recibido_en: hace(90) }];
  assert.deepEqual(acepta(ctx({ previos, geo: { gps_a_previo_m: 40_000 } })), []);
});
test('AC-15 BR-06: la ETA pasada por más de 30 min es retraso; 30 min exactos no', () => {
  assert.equal(acepta(ctx({ envio: { eta: hace(31) } }))[0].regla, 'BR-06');
  assert.deepEqual(acepta(ctx({ envio: { eta: hace(30) } })), []);
});
test('AC-15 BR-06: severidad alta si la demora supera 2 h', () => {
  const [a] = acepta(ctx({ envio: { eta: hace(200) } }));
  assert.equal(a.severidad, 'alta');
});
test('AC-15 BR-06: no aplica entre eventos del mismo punto de control', () => {
  const previos = [{ id: 'e1', estado: 'RECOLECTADO', punto_control_id: P2, registrado_en: hace(500), recibido_en: hace(500) }];
  assert.deepEqual(acepta(ctx({ previos, geo: { gps_a_previo_m: 0, punto_previo_a_punto_m: 0 } })), []);
});

// ───────── BR-08 y BR-10 ─────────
test('AC-12 BR-08: GPS a 1,2 km del punto declarado se rechaza con INCONSISTENCIA', () => {
  const r = rechazo(ctx({ geo: { gps_a_punto_m: 1200 } }));
  assert.equal(r.regla, 'BR-08');
  assert.equal(r.tipo, 'INCONSISTENCIA');
  assert.match(r.mensaje, /1,2 km/);
});
test('AC-12 BR-08: 200 m se acepta y 201 m se rechaza (radio_m)', () => {
  acepta(ctx({ geo: { gps_a_punto_m: 200 } }));
  assert.equal(rechazo(ctx({ geo: { gps_a_punto_m: 201 } })).regla, 'BR-08');
  acepta(ctx({ punto: { radio_m: 300 }, geo: { gps_a_punto_m: 250 } }));
});
test('AC-12 BR-10: precisión > 100 m se rechaza; 100 m y ausente se aceptan', () => {
  assert.equal(rechazo(ctx({ evento: { precision_m: 100.1 } })).regla, 'BR-10');
  acepta(ctx({ evento: { precision_m: 100 } }));
  acepta(ctx({ evento: { precision_m: null } }));
});

// ───────── BR-09 y BR-14 ─────────
test('AC-13 BR-09: velocidad > 120 km/h se rechaza con INCONSISTENCIA', () => {
  // 61 km en 30 min = 122 km/h
  const r = rechazo(ctx({ geo: { gps_a_previo_m: 61_000, punto_previo_a_punto_m: 61_000 } }));
  assert.equal(r.regla, 'BR-09');
  assert.equal(r.tipo, 'INCONSISTENCIA');
});
test('AC-13 BR-09: exactamente 120 km/h se acepta', () => {
  acepta(ctx({ geo: { gps_a_previo_m: 60_000, punto_previo_a_punto_m: 60_000 } }));
});
test('AC-13 BR-09: el ruido GPS (< 500 m) no cuenta aunque el intervalo sea de 1 s', () => {
  const previos = [{ id: 'e1', estado: 'RECOLECTADO', punto_control_id: P2, registrado_en: new Date(AHORA.getTime() - 1000), recibido_en: hace(30) }];
  acepta(ctx({ previos, geo: { gps_a_previo_m: 100, punto_previo_a_punto_m: 0 } }));
});
test('AC-60 BR-14: a 160 km se acepta (tolerancia) y a 166 km se rechaza', () => {
  const previos = [{ id: 'e1', estado: 'RECOLECTADO', punto_control_id: P1, registrado_en: hace(24 * 60 - 60), recibido_en: hace(24 * 60 - 60) }];
  const ok = ctx({ previos, geo: { gps_a_previo_m: 160_000, punto_previo_a_punto_m: 160_000 } });
  acepta({ ...ok, ruta: { ...ok.ruta, puntos: ok.ruta.puntos.map((p) => ({ ...p, tiempo_estimado_min: 0 })) } });
  const r = rechazo(ctx({ previos, geo: { gps_a_previo_m: 166_000, punto_previo_a_punto_m: 166_000 } }));
  assert.equal(r.regla, 'BR-14');
  assert.equal(r.tipo, 'INCONSISTENCIA');
});
test('AC-60 BR-14: exactamente 165 km se acepta', () => {
  const previos = [{ id: 'e1', estado: 'RECOLECTADO', punto_control_id: P1, registrado_en: hace(24 * 60 - 60), recibido_en: hace(24 * 60 - 60) }];
  const avisos = acepta(ctx({ previos, geo: { gps_a_previo_m: 165_000, punto_previo_a_punto_m: 165_000 } }));
  assert.ok(avisos.every((a) => a.regla !== 'BR-14'));
});

// ───────── BR-11 y BR-12 ─────────
test('AC-14 BR-11: un punto fuera de la ruta se rechaza con alerta DESVIO', () => {
  const r = rechazo(ctx({ evento: { punto_control_id: FUERA }, punto: { id: FUERA } }));
  assert.equal(r.regla, 'BR-11');
  assert.equal(r.tipo, 'DESVIO');
  assert.equal(r.severidad, 'alta');
});
test('AC-14 BR-11: volver a un punto anterior de la ruta se rechaza; avanzar saltando puntos se acepta', () => {
  const previos = [{ id: 'e1', estado: 'RECOLECTADO', punto_control_id: P3, registrado_en: hace(30), recibido_en: hace(30) }];
  assert.equal(rechazo(ctx({ previos })).regla, 'BR-11');
  acepta(ctx({ evento: { punto_control_id: P3 }, punto: { id: P3 } }));
});
test('AC-16 BR-12: > 5 km de la línea de la ruta acepta con alerta DESVIO (BR-16: lleva la regla)', () => {
  const [a] = acepta(ctx({ geo: { gps_a_trayecto_m: 5001 } }));
  assert.equal(a.regla, 'BR-12');
  assert.equal(a.tipo, 'DESVIO');
  assert.equal(a.severidad, 'alta');
});
test('AC-16 BR-12: exactamente 5 km y estados distintos de EN_TRANSITO no alertan', () => {
  assert.deepEqual(acepta(ctx({ geo: { gps_a_trayecto_m: 5000 } })), []);
  assert.deepEqual(acepta(ctx({ envio: { estado: 'CREADO' }, previos: [], evento: { estado: 'RECOLECTADO', punto_control_id: P1 }, punto: { id: P1 }, geo: { gps_a_trayecto_m: 9000 } })), []);
});

// ───────── BR-13 y BR-15 ─────────
test('AC-09 BR-13: mismo envío+estado+punto en < 60 s devuelve el existente', () => {
  const previos = [{ id: 'e9', estado: 'EN_TRANSITO', punto_control_id: P2, registrado_en: hace(1), recibido_en: new Date(AHORA.getTime() - 59_000) }];
  const r = evaluar(ctx({ envio: { estado: 'EN_TRANSITO' }, previos }));
  assert.equal(r.resultado, 'duplicado');
  assert.equal(r.existente.id, 'e9');
});
test('AC-09 BR-13: pasados 60 s se evalúa como nuevo (y BR-02 lo rechaza)', () => {
  const previos = [{ id: 'e9', estado: 'EN_TRANSITO', punto_control_id: P2, registrado_en: hace(1), recibido_en: new Date(AHORA.getTime() - 61_000) }];
  assert.equal(rechazo(ctx({ envio: { estado: 'EN_TRANSITO' }, previos })).regla, 'BR-02');
});
test('AC-55 BR-15: punto de control inactivo → rechazo 403 sin alerta de negocio', () => {
  const r = rechazo(ctx({ punto: { activo: false } }));
  assert.equal(r.regla, 'BR-15');
  assert.equal(r.tipo, null);
  assert.equal(r.http, 403);
});
test('punto de control inexistente → 404 sin alerta (paso 4 de la precedencia)', () => {
  const r = rechazo(ctx({ punto: null }));
  assert.equal(r.http, 404);
  assert.equal(r.tipo, null);
});

// ───────── Transversales ─────────
test('AC-61 el motor evalúa BR-15 antes que las demás reglas y los rechazos siguen un orden estable', () => {
  // Cumple varias violaciones a la vez: gana la primera del orden (BR-03 cerrado).
  const r = rechazo(ctx({ envio: { estado: 'ENTREGADO' }, geo: { gps_a_punto_m: 9000 }, evento: { precision_m: 500 } }));
  assert.equal(r.regla, 'BR-03');
});
test('BR-16: todo rechazo y todo aviso lleva su ID BR-xx y un mensaje', () => {
  const casos = [
    rechazo(ctx({ geo: { gps_a_punto_m: 999 } })),
    rechazo(ctx({ evento: { precision_m: 999 } })),
    ...acepta(ctx({ geo: { gps_a_trayecto_m: 9000 }, envio: { eta: hace(300) } })),
  ];
  assert.ok(casos.length >= 3);
  for (const c of casos) {
    assert.match(c.regla, /^BR-\d{2}$/);
    assert.ok(c.mensaje.length > 5);
    assert.ok(['baja', 'media', 'alta'].includes(c.severidad));
  }
});
test('los umbrales son configurables', () => {
  assert.equal(rechazo(ctx({ umbrales: { precision_max_m: 5 } })).regla, 'BR-10');
  acepta(ctx({ evento: { precision_m: 150 }, umbrales: { precision_max_m: 200 } }));
});

// ───────── Precedencia (business-rules.md, «Precedencia y códigos HTTP») ─────────
test('la precedencia de shared cubre exactamente las reglas implementadas', () => {
  const implementadas = [...Object.keys(reglasDeEvento), ...Object.keys(avisosPorId)].sort();
  const esperadas = PRECEDENCIA_REGLAS.filter((id) => id !== 'BR-13').sort(); // BR-13 se resuelve en el motor
  assert.deepEqual(implementadas, esperadas);
});
test('precedencia: con varias violaciones gana la primera de PRECEDENCIA_REGLAS', () => {
  const viejoYAnterior = ctx({ evento: { registrado_en: hace(25 * 60) } }); // BR-05 y BR-04 (anterior al último)
  assert.equal(rechazo(viejoYAnterior).regla, 'BR-05');
  const futuroYRetroceso = ctx({ envio: { estado: 'EN_TRANSITO' }, evento: { estado: 'RECOLECTADO', registrado_en: new Date(AHORA.getTime() + 10 * MIN) } });
  assert.equal(rechazo(futuroYRetroceso).regla, 'BR-04'); // tiempo antes que secuencia
  const secuenciaYRuta = ctx({ evento: { estado: 'ENTREGADO', punto_control_id: FUERA }, punto: { id: FUERA } });
  assert.equal(rechazo(secuenciaYRuta).regla, 'BR-01');
  const rutaYUbicacion = ctx({ evento: { punto_control_id: FUERA }, punto: { id: FUERA }, geo: { gps_a_punto_m: 5000 } });
  assert.equal(rechazo(rutaYUbicacion).regla, 'BR-11');
  const ubicacionYPrecision = ctx({ evento: { precision_m: 500 }, geo: { gps_a_punto_m: 5000 } });
  assert.equal(rechazo(ubicacionYPrecision).regla, 'BR-08');
  const precisionYDistancia = ctx({ evento: { precision_m: 500 }, geo: { punto_previo_a_punto_m: 400_000, gps_a_previo_m: 400_000 } });
  assert.equal(rechazo(precisionYDistancia).regla, 'BR-10');
  const distanciaYVelocidad = ctx({ geo: { punto_previo_a_punto_m: 400_000, gps_a_previo_m: 400_000 } });
  assert.equal(rechazo(distanciaYVelocidad).regla, 'BR-14'); // BR-14 antes que BR-09
  const cerradoYTiempo = ctx({ envio: { estado: 'ENTREGADO' }, evento: { registrado_en: hace(25 * 60) } });
  assert.equal(rechazo(cerradoYTiempo).regla, 'BR-03');
});
test('precedencia: el duplicado (BR-13) gana sobre las reglas de secuencia y solo se evalúa con punto activo', () => {
  const previos = [{ id: 'e9', estado: 'EN_TRANSITO', punto_control_id: P2, registrado_en: hace(1), recibido_en: new Date(AHORA.getTime() - 5000) }];
  assert.equal(evaluar(ctx({ envio: { estado: 'EN_TRANSITO' }, previos })).resultado, 'duplicado');
  assert.equal(rechazo(ctx({ envio: { estado: 'EN_TRANSITO' }, previos, punto: { activo: false } })).regla, 'BR-15');
});
