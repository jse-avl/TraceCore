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
