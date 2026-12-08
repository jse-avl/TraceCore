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

import { envioNuevoSchema, rutaNuevaSchema } from '../src/index.js';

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
