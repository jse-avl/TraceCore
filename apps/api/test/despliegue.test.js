import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepararBaseDeDatos, sembrarDemo } from '../scripts/arrancar.js';
import { ejecutarSmoke, esperarSalud, formatear, normalizarUrl } from '../scripts/smoke.js';
import { smtpConfigurado } from '../src/alertas/index.js';
import { crearMensajeria, leerCredencial } from '../src/alertas/push.js';

const sinLog = { warn() {} };

test('AC-74: el arranque migra siempre y siembra solo con SEED_DEMO=true', async () => {
  const llamadas = [];
  const aplicarScripts = async (o) => { llamadas.push(o.tabla); return [o.tabla]; };
  const log = () => {};
  const base = { DATABASE_URL: 'postgres://x' };

  assert.deepEqual(await prepararBaseDeDatos({ env: base, aplicarScripts, log }), { migraciones: ['schema_migrations'], seeds: [] });
  assert.deepEqual(llamadas, ['schema_migrations']);

  llamadas.length = 0;
  const r = await prepararBaseDeDatos({ env: { ...base, SEED_DEMO: 'true' }, aplicarScripts, log });
  assert.deepEqual(llamadas, ['schema_migrations', 'schema_seeds']);
  assert.deepEqual(r.seeds, ['schema_seeds']);
  assert.equal(sembrarDemo({ SEED_DEMO: 'false' }), false);
});

test('AC-74: sin DATABASE_URL el arranque falla con un mensaje claro y un error de migración detiene el arranque', async () => {
  await assert.rejects(prepararBaseDeDatos({ env: {}, log: () => {} }), /DATABASE_URL/);
  const aplicarScripts = async () => { throw new Error('Falló 001_init.sql'); };
  await assert.rejects(prepararBaseDeDatos({ env: { DATABASE_URL: 'x' }, aplicarScripts, log: () => {} }), /001_init/);
});

test('AC-75: en producción el correo exige SMTP_HOST; en desarrollo se usa Mailpit', () => {
  assert.equal(smtpConfigurado({ NODE_ENV: 'production' }), false);
  assert.equal(smtpConfigurado({ NODE_ENV: 'production', SMTP_HOST: '  ' }), false);
  assert.equal(smtpConfigurado({ NODE_ENV: 'production', SMTP_HOST: 'smtp-relay.brevo.com' }), true);
  assert.equal(smtpConfigurado({}), true);
});

test('AC-76: credenciales FCM en base64 o JSON; inválidas o ausentes dejan el push desactivado', () => {
  const cred = { project_id: 'demo', client_email: 'a@b.c', private_key: 'k' };
  const b64 = Buffer.from(JSON.stringify(cred)).toString('base64');
  assert.deepEqual(leerCredencial({ FCM_SERVICE_ACCOUNT_BASE64: b64 }, sinLog), cred);
  assert.deepEqual(leerCredencial({ FCM_SERVICE_ACCOUNT_JSON: JSON.stringify(cred) }, sinLog), cred);
  assert.equal(leerCredencial({}, sinLog), null);
  assert.equal(leerCredencial({ FCM_SERVICE_ACCOUNT_BASE64: 'no-es-json' }, sinLog), null);
  assert.equal(crearMensajeria({}, sinLog), null);
  assert.equal(crearMensajeria({ FCM_SERVICE_ACCOUNT_BASE64: 'basura' }, sinLog), null);
  // JSON válido pero clave privada falsa: firebase-admin rechaza y no rompe la API
  assert.equal(crearMensajeria({ FCM_SERVICE_ACCOUNT_BASE64: b64 }, sinLog), null);
});

function respuesta(status, cuerpo = {}) {
  return { ok: status >= 200 && status < 300, status, json: async () => cuerpo, text: async () => (typeof cuerpo === 'string' ? cuerpo : '') };
}

test('AC-77: normalizarUrl acepta la raíz o VITE_API_URL', () => {
  assert.equal(normalizarUrl('https://api.onrender.com/'), 'https://api.onrender.com');
  assert.equal(normalizarUrl('https://api.onrender.com/api/v1'), 'https://api.onrender.com');
});

test('AC-77: esperarSalud reintenta durante el arranque en frío', async () => {
  let n = 0;
  const fetchFn = async () => { n += 1; if (n < 3) throw new Error('timeout'); return respuesta(200, { status: 'ok' }); };
  assert.equal(await esperarSalud('http://x', { fetchFn, dormir: async () => {}, pausaMs: 0 }), true);
  assert.equal(n, 3);
  await assert.rejects(
    esperarSalud('http://x', { fetchFn: async () => respuesta(503), intentos: 2, dormir: async () => {} }),
    /HTTP 503/,
  );
});

test('AC-77: el smoke pasa con salud, login por rol y lecturas del supervisor', async () => {
  const fetchFn = async (url, init = {}) => {
    if (url.endsWith('/health')) return respuesta(200, { status: 'ok' });
    if (url.endsWith('/auth/login')) {
      const { email } = JSON.parse(init.body);
      return respuesta(200, { token: 't', usuario: { rol: email.split('@')[0] } });
    }
    if (url === 'http://web') return respuesta(200, '<div id="root"></div>');
    return respuesta(200, []);
  };
  const r = await ejecutarSmoke('http://api/', { web: 'http://web', fetchFn, dormir: async () => {} });
  assert.ok(r.every((x) => x.ok), formatear(r));
  assert.equal(r.length, 7);
});

test('AC-77: el smoke reporta los fallos (login rechazado) sin lanzar', async () => {
  const fetchFn = async (url) => {
    if (url.endsWith('/health')) return respuesta(200, { status: 'ok' });
    return respuesta(401, { error: 'x' });
  };
  const r = await ejecutarSmoke('http://api', { fetchFn, dormir: async () => {} });
  assert.equal(r.filter((x) => !x.ok).length, 3);
  assert.match(formatear(r), /FALLA login supervisor — HTTP 401/);
});

test('AC-77: si /health no responde el smoke se detiene tras un solo fallo', async () => {
  const r = await ejecutarSmoke('http://api', { fetchFn: async () => respuesta(502), intentos: 1, dormir: async () => {} });
  assert.deepEqual(r.map((x) => x.nombre), ['GET /health']);
  assert.equal(r[0].ok, false);
});
