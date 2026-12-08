import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { cargarConfig } from '../src/config.js';
import { crearLimitador } from '../src/auth/limitador.js';
import { crearBaseDePrueba, arrancar, tokenDe, USUARIOS } from '../testing/db.js';

const config = cargarConfig({ JWT_SECRET: 'secreto-de-prueba' });
let bd, srv;

before(async () => {
  bd = await crearBaseDePrueba();
  if (!bd) return;
  srv = await arrancar(createApp({ db: bd.pool, config }));
});
after(async () => {
  await srv?.cerrar();
  await bd?.cerrar();
});


test('AC-01 login correcto devuelve JWT con sub y rol', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const r = await srv.peticion('POST', '/auth/login', { cuerpo: USUARIOS.supervisor });
  assert.equal(r.status, 200);
  const claims = jwt.verify(r.body.token, 'secreto-de-prueba');
  assert.equal(claims.rol, 'supervisor');
  assert.equal(claims.sub, '00000000-0000-0000-0000-000000000001');
  assert.equal(r.body.usuario.email, USUARIOS.supervisor.email);
  assert.equal(r.body.usuario.password_hash, undefined);
});

test('AC-02 credenciales inválidas → 401 sin revelar si el email existe', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const mala = await srv.peticion('POST', '/auth/login', { cuerpo: { email: USUARIOS.operador.email, password: 'incorrecta1' } });
  const inexistente = await srv.peticion('POST', '/auth/login', { cuerpo: { email: 'nadie@tracecore.test', password: 'incorrecta1' } });
  assert.equal(mala.status, 401);
  assert.equal(inexistente.status, 401);
  assert.deepEqual(mala.body, inexistente.body);
});

test('login con cuerpo inválido → 400', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const r = await srv.peticion('POST', '/auth/login', { cuerpo: { email: 'no-es-email', password: '1' } });
  assert.equal(r.status, 400);
});

test('GET /auth/me devuelve el usuario actual', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const token = await tokenDe(srv.peticion, 'cliente');
  const r = await srv.peticion('GET', '/auth/me', { token });
  assert.equal(r.status, 200);
  assert.equal(r.body.rol, 'cliente');
});

test('AC-49 token expirado o con firma inválida → 401', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const sub = '00000000-0000-0000-0000-000000000001';
  const expirado = jwt.sign({ rol: 'supervisor' }, 'secreto-de-prueba', { subject: sub, expiresIn: -10 });
  const otraClave = jwt.sign({ rol: 'supervisor' }, 'otra-clave', { subject: sub, expiresIn: '1h' });
  for (const token of [expirado, otraClave, 'basura']) {
    const r = await srv.peticion('GET', '/auth/me', { token });
    assert.equal(r.status, 401);
    assert.equal(r.body.error.codigo, 'NO_AUTENTICADO');
  }
});

test('AC-50 token ausente o sin esquema Bearer → 401', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  assert.equal((await srv.peticion('GET', '/auth/me')).status, 401);
  assert.equal((await srv.peticion('GET', '/auth/me', { headers: { authorization: 'Basic abc' } })).status, 401);
});

test('AC-51 contraseñas con bcrypt costo ≥ 10 y nunca expuestas', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const { rows } = await bd.pool.query('SELECT password_hash FROM usuarios');
  assert.ok(rows.length >= 3);
  for (const { password_hash: h } of rows) {
    assert.match(h, /^\$2[ab]\$(\d{2})\$/);
    assert.ok(Number(h.slice(4, 6)) >= 10);
    assert.doesNotMatch(h, /tracecore123/);
  }
  const token = await tokenDe(srv.peticion, 'operador');
  const me = await srv.peticion('GET', '/auth/me', { token });
  assert.ok(!JSON.stringify(me.body).includes('password'));
});

test('AC-52 el 6.º intento fallido → 429 con Retry-After, incluso con la clave correcta', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const app = createApp({ db: bd.pool, config, limitadorLogin: crearLimitador({ max: 5, ventanaMs: 60_000 }) });
  const s = await arrancar(app);
  try {
    for (let i = 0; i < 5; i++) {
      const r = await s.peticion('POST', '/auth/login', { cuerpo: { email: USUARIOS.operador.email, password: 'incorrecta1' } });
      assert.equal(r.status, 401);
    }
    const bloqueado = await s.peticion('POST', '/auth/login', { cuerpo: USUARIOS.operador });
    assert.equal(bloqueado.status, 429);
    assert.ok(Number(bloqueado.headers.get('retry-after')) > 0);
    // Otro email no se ve afectado.
    assert.equal((await s.peticion('POST', '/auth/login', { cuerpo: USUARIOS.cliente })).status, 200);
  } finally {
    await s.cerrar();
  }
});

test('AC-52 (unidad) la ventana expira y libera el bloqueo', () => {
  let t = 0;
  const l = crearLimitador({ max: 2, ventanaMs: 1000, ahora: () => t });
  l.registrarFallo('k'); l.registrarFallo('k');
  assert.ok(l.bloqueadoPor('k') > 0);
  t = 1001;
  assert.equal(l.bloqueadoPor('k'), 0);
});

test('AC-03 rol sin permiso → 403 (requerirRol)', async () => {
  const { requerirRol } = await import('../src/auth/middleware.js');
  let err;
  requerirRol('supervisor')({ usuario: { rol: 'cliente' } }, null, (e) => { err = e; });
  assert.equal(err.status, 403);
  let ok = 'no';
  requerirRol('supervisor')({ usuario: { rol: 'supervisor' } }, null, (e) => { ok = e; });
  assert.equal(ok, undefined);
});

test('POST /auth/push-suscripciones registra el token (upsert)', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const token = await tokenDe(srv.peticion, 'operador');
  assert.equal((await srv.peticion('POST', '/auth/push-suscripciones', { token, cuerpo: { fcm_token: 'abc' } })).status, 201);
  assert.equal((await srv.peticion('POST', '/auth/push-suscripciones', { token, cuerpo: { fcm_token: 'abc' } })).status, 201);
  assert.equal((await srv.peticion('POST', '/auth/push-suscripciones', { token, cuerpo: {} })).status, 400);
  const { rows } = await bd.pool.query("SELECT count(*)::int n FROM suscripciones_push WHERE fcm_token='abc'");
  assert.equal(rows[0].n, 1);
});
