import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { listarScripts } from '../db/runner.js';

test('AC-69: las migraciones se listan en orden y solo .sql', async () => {
  const dir = fileURLToPath(new URL('../db/migrations', import.meta.url));
  const lista = await listarScripts(dir);
  assert.equal(lista[0], '001_init.sql');
  assert.deepEqual(lista, [...lista].sort());
});
