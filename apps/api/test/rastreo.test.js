import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { cargarConfig } from '../src/config.js';
import { crearBaseDePrueba, arrancar, tokenDe } from '../testing/db.js';

const RUTA1 = '20000000-0000-0000-0000-000000000001';
const OPERADOR = '00000000-0000-0000-0000-000000000002';
const P = { cristobal: '10000000-0000-0000-0000-000000000004', fz: '10000000-0000-0000-0000-000000000005', pacifico: '10000000-0000-0000-0000-000000000002', entrega: '10000000-0000-0000-0000-000000000008' };
let bd, srv, sup, cli, ope;

before(async () => {
  bd = await crearBaseDePrueba();
  if (!bd) return;
  srv = await arrancar(createApp({ db: bd.pool, config: cargarConfig({ JWT_SECRET: 't' }) }));
  [sup, cli, ope] = await Promise.all(['supervisor', 'cliente', 'operador'].map((r) => tokenDe(srv.peticion, r)));
  // Envío con 4 eventos insertados fuera de orden para comprobar el orden cronológico.
  const { rows: [e] } = await bd.pool.query("INSERT INTO envios (codigo, cliente_id, ruta_id, estado) VALUES ('RT-4','00000000-0000-0000-0000-000000000003',$1,'EN_DISTRIBUCION') RETURNING id", [RUTA1]);
  const ev = [['EN_DISTRIBUCION', 'pacifico', 60, -79.6150, 8.9740], ['RECOLECTADO', 'cristobal', 300, -79.9087, 9.3547], ['EN_TRANSITO', 'fz', 240, -79.8960, 9.3550], ['EN_TRANSITO', 'pacifico', 120, -79.6150, 8.9740]];
  for (const [estado, p, hace, lng, lat] of ev) {
    await bd.pool.query(
      `INSERT INTO eventos (envio_id, punto_control_id, operador_id, estado, ubicacion, precision_m, registrado_en, recibido_en)
       VALUES ($1,$2,$3,$4,ST_SetSRID(ST_MakePoint($5,$6),4326), 7, now() - make_interval(mins => $7), now() - make_interval(mins => $7))`,
      [e.id, P[p], OPERADOR, estado, lng, lat, hace]);
  }
});
after(async () => { await srv?.cerrar(); await bd?.cerrar(); });

test('AC-17 el historial devuelve los 4 eventos en orden cronológico con punto de control y hora', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const r = await srv.peticion('GET', '/envios/RT-4/historial', { token: sup });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.map((e) => e.estado), ['RECOLECTADO', 'EN_TRANSITO', 'EN_TRANSITO', 'EN_DISTRIBUCION']);
  assert.deepEqual(r.body.map((e) => e.punto_control.codigo), ['COL-CRISTOBAL', 'COL-FZ', 'PTY-PACIFICO', 'PTY-PACIFICO']);
  const horas = r.body.map((e) => Date.parse(e.registrado_en));
  assert.deepEqual(horas, [...horas].sort((a, b) => a - b));
  assert.ok(r.body.every((e) => e.id && e.ubicacion.lat && e.ubicacion.lng));
});

test('AC-17 el cliente dueño ve su historial; uno ajeno recibe 404; el operador 403; sin token 401', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  assert.equal((await srv.peticion('GET', '/envios/RT-4/historial', { token: cli })).status, 200);
  await bd.pool.query("INSERT INTO usuarios (nombre,email,password_hash,rol) VALUES ('Otro','o@t.test','x','cliente')");
  await bd.pool.query("INSERT INTO envios (codigo, cliente_id, ruta_id) SELECT 'AJ-1', id, $1 FROM usuarios WHERE email = 'o@t.test'", [RUTA1]);
  assert.equal((await srv.peticion('GET', '/envios/AJ-1/historial', { token: cli })).status, 404);
  assert.equal((await srv.peticion('GET', '/envios/AJ-1/rastreo', { token: cli })).status, 404);
  assert.equal((await srv.peticion('GET', '/envios/RT-4/historial', { token: ope })).status, 403);
  assert.equal((await srv.peticion('GET', '/envios/RT-4/historial')).status, 401);
  assert.equal((await srv.peticion('GET', '/envios/NO-EXISTE/historial', { token: sup })).status, 404);
});

test('AC-63 historial?desde= devuelve solo los eventos recibidos después (reconexión sin duplicados)', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const todos = (await srv.peticion('GET', '/envios/RT-4/historial', { token: sup })).body;
  const corte = todos[1].recibido_en; // el cliente vio hasta el 2.º
  const r = await srv.peticion('GET', `/envios/RT-4/historial?desde=${encodeURIComponent(corte)}`, { token: sup });
  assert.deepEqual(r.body.map((e) => e.id), todos.slice(2).map((e) => e.id));
  assert.equal((await srv.peticion('GET', '/envios/RT-4/historial?desde=ayer', { token: sup })).status, 400);
});

test('AC-18 el rastreo es una FeatureCollection con ruta, puntos de control, eventos y posición actual', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const r = await srv.peticion('GET', '/envios/RT-4/rastreo', { token: cli });
  assert.equal(r.status, 200);
  assert.equal(r.body.type, 'FeatureCollection');
  const por = (tipo) => r.body.features.filter((f) => f.properties.tipo === tipo);
  assert.equal(por('ruta').length, 1);
  assert.equal(por('ruta')[0].geometry.type, 'LineString');
  assert.equal(por('punto_control').length, 4);
  assert.deepEqual(por('punto_control').map((f) => f.properties.orden), [1, 2, 3, 4]);
  assert.deepEqual(por('punto_control').map((f) => f.properties.visitado), [true, true, true, false]);
  assert.equal(por('evento').length, 4);
  assert.equal(por('posicion_actual').length, 1);
  const [lng, lat] = por('posicion_actual')[0].geometry.coordinates;
  assert.ok(Math.abs(lng + 79.615) < 1e-6 && Math.abs(lat - 8.974) < 1e-6, 'coordenadas GeoJSON [lng, lat] del último evento');
  assert.equal(por('posicion_actual')[0].properties.estado, 'EN_DISTRIBUCION');
  assert.equal(r.body.properties.envio.codigo, 'RT-4');
});

test('AC-18 un envío sin eventos no tiene posición actual', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const r = await srv.peticion('GET', '/envios/TC-0002/rastreo', { token: sup });
  assert.equal(r.status, 200);
  assert.equal(r.body.features.filter((f) => f.properties.tipo === 'posicion_actual').length, 0);
  assert.equal(r.body.features.filter((f) => f.properties.tipo === 'punto_control').length, 3);
});
