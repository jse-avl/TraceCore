import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOOLS } from '../src/tools.js';

test('expone las tres herramientas previstas', () => {
  assert.deepEqual(
    TOOLS.map((t) => t.name),
    ['consultar_envio', 'listar_alertas', 'generar_informe'],
  );
});
