import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esTransicionValida, eventoNuevoSchema } from '../src/index.js';

test('transición nominal válida y salto inválido', () => {
  assert.equal(esTransicionValida('CREADO', 'RECOLECTADO'), true);
  assert.equal(esTransicionValida('CREADO', 'ENTREGADO'), false);
});

test('evento con estado desconocido es rechazado', () => {
  const r = eventoNuevoSchema.safeParse({ estado: 'X' });
  assert.equal(r.success, false);
});

import { PRECEDENCIA_REGLAS, CODIGOS_REGLA, envioNuevoSchema, rutaNuevaSchema } from '../src/index.js';

test('la precedencia solo usa códigos BR válidos y sin repetir', () => {
  for (const r of PRECEDENCIA_REGLAS) assert.ok(CODIGOS_REGLA.includes(r));
  assert.equal(new Set(PRECEDENCIA_REGLAS).size, PRECEDENCIA_REGLAS.length);
});

test('envioNuevoSchema exige cliente y ruta con uuid', () => {
  assert.ok(envioNuevoSchema.safeParse({ cliente_id: '00000000-0000-0000-0000-000000000003', ruta_id: '20000000-0000-0000-0000-000000000001' }).success);
  assert.ok(!envioNuevoSchema.safeParse({ cliente_id: 'x', ruta_id: 'y' }).success);
});

test('rutaNuevaSchema exige al menos 2 puntos y aplica valores por defecto', () => {
  const p = { punto_control_id: '10000000-0000-0000-0000-000000000001' };
  assert.ok(!rutaNuevaSchema.safeParse({ nombre: 'R', puntos: [p] }).success);
  const ok = rutaNuevaSchema.parse({ nombre: 'R', puntos: [p, p] });
  assert.equal(ok.internacional, false);
  assert.equal(ok.puntos[0].tiempo_estimado_min, 0);
});

test('los IDs del seed (no RFC 4122) son aceptados en los contratos', () => {
  const r = eventoNuevoSchema.safeParse({
    estado: 'EN_TRANSITO', punto_control_id: '10000000-0000-0000-0000-000000000005', ubicacion: { lat: 9.35, lng: -79.89 },
  });
  assert.equal(r.success, true);
});

import { entregasPorDiaQuerySchema, entregaDiaSchema, clienteSchema } from '../src/index.js';

test('entregasPorDiaQuerySchema usa 14 días por defecto y limita a 90', () => {
  assert.equal(entregasPorDiaQuerySchema.parse({}).dias, 14);
  assert.equal(entregasPorDiaQuerySchema.parse({ dias: '30' }).dias, 30);
  assert.ok(!entregasPorDiaQuerySchema.safeParse({ dias: 91 }).success);
  assert.ok(!entregasPorDiaQuerySchema.safeParse({ dias: 0 }).success);
});

test('entregaDiaSchema y clienteSchema validan la forma de las respuestas', () => {
  assert.ok(entregaDiaSchema.safeParse({ fecha: '2026-12-08', a_tiempo: 2, tarde: 0 }).success);
  assert.ok(!entregaDiaSchema.safeParse({ fecha: '08/12/2026', a_tiempo: 2, tarde: 0 }).success);
  assert.ok(clienteSchema.safeParse({ id: '00000000-0000-0000-0000-000000000003', nombre: 'Cliente Demo', email: 'cliente@tracecore.test' }).success);
});
