import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargarConfig } from '../src/config.js';

test('producción exige JWT_SECRET propio: sin definir o con el valor de .env.example falla', () => {
  assert.throws(() => cargarConfig({ NODE_ENV: 'production' }), /JWT_SECRET/);
  assert.throws(() => cargarConfig({ NODE_ENV: 'production', JWT_SECRET: 'cambia-esto-en-produccion' }), /JWT_SECRET/);
  assert.equal(cargarConfig({ NODE_ENV: 'production', JWT_SECRET: 'uno-real-y-largo' }).jwtSecret, 'uno-real-y-largo');
});

test('fuera de producción usa valores por defecto de desarrollo y lee JWT_EXPIRA / LOGIN_*', () => {
  const dev = cargarConfig({});
  assert.equal(dev.jwtExpira, '8h');
  const c = cargarConfig({ JWT_EXPIRA: '1h', LOGIN_MAX_INTENTOS: '3', LOGIN_VENTANA_MS: '1000' });
  assert.deepEqual([c.jwtExpira, c.loginMaxIntentos, c.loginVentanaMs], ['1h', 3, 1000]);
});
