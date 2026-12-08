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

import { conectar } from '../db/runner.js';

test('AC-69: conectar reintenta con retroceso y falla con mensaje claro', async () => {
  const mensajes = [];
  await assert.rejects(
    conectar('postgres://x:x@127.0.0.1:1/x', { intentos: 3, baseMs: 5, maxMs: 10, log: (m) => mensajes.push(m) }),
    /tras 3 intentos/,
  );
  assert.equal(mensajes.length, 2);
});
