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

import { PRECEDENCIA_REGLAS, CODIGOS_REGLA } from '../src/index.js';

test('la precedencia solo usa códigos BR válidos y sin repetir', () => {
  for (const r of PRECEDENCIA_REGLAS) assert.ok(CODIGOS_REGLA.includes(r));
  assert.equal(new Set(PRECEDENCIA_REGLAS).size, PRECEDENCIA_REGLAS.length);
});
