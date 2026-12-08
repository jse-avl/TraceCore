import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { cargarConfig } from '../src/config.js';
import { crearBaseDePrueba, arrancar, tokenDe } from '../testing/db.js';

const CLIENTE = '00000000-0000-0000-0000-000000000003';
const RUTA1 = '20000000-0000-0000-0000-000000000001';
let bd, srv, sup, cli, ope;

before(async () => {
  bd = await crearBaseDePrueba();
  if (!bd) return;
  srv = await arrancar(createApp({ db: bd.pool, config: cargarConfig({ JWT_SECRET: 't' }) }));
  [sup, cli, ope] = await Promise.all(['supervisor', 'cliente', 'operador'].map((r) => tokenDe(srv.peticion, r)));
});
after(async () => { await srv?.cerrar(); await bd?.cerrar(); });

test('AC-04 el supervisor crea un envío con código único TC-xxxx y estado CREADO', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const a = await srv.peticion('POST', '/envios', { token: sup, cuerpo: { cliente_id: CLIENTE, ruta_id: RUTA1 } });
  const b = await srv.peticion('POST', '/envios', { token: sup, cuerpo: { cliente_id: CLIENTE, ruta_id: RUTA1 } });
  assert.equal(a.status, 201);
  assert.equal(a.body.estado, 'CREADO');
  assert.match(a.body.codigo, /^TC-\d{4}$/);
  assert.notEqual(a.body.codigo, b.body.codigo);
  assert.equal(a.body.codigo, 'TC-0004'); // el seed ya trae TC-0001..0003
});

test('AC-04 códigos únicos con creación concurrente', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const rs = await Promise.all(Array.from({ length: 8 }, () => srv.peticion('POST', '/envios', { token: sup, cuerpo: { cliente_id: CLIENTE, ruta_id: RUTA1 } })));
  assert.ok(rs.every((r) => r.status === 201));
  assert.equal(new Set(rs.map((r) => r.body.codigo)).size, 8);
});

test('AC-04 cuerpo inválido, cliente o ruta inexistentes → 400', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  assert.equal((await srv.peticion('POST', '/envios', { token: sup, cuerpo: { cliente_id: 'x' } })).status, 400);
  const sinRuta = await srv.peticion('POST', '/envios', { token: sup, cuerpo: { cliente_id: CLIENTE, ruta_id: '99999999-0000-0000-0000-000000000000' } });
  assert.equal(sinRuta.body.error.codigo, 'RUTA_INVALIDA');
  const noCliente = await srv.peticion('POST', '/envios', { token: sup, cuerpo: { cliente_id: '00000000-0000-0000-0000-000000000002', ruta_id: RUTA1 } });
  assert.equal(noCliente.body.error.codigo, 'CLIENTE_INVALIDO');
});

test('AC-05 el cliente solo ve sus envíos', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const { rows: [otro] } = await bd.pool.query(
    "INSERT INTO usuarios (nombre,email,password_hash,rol) VALUES ('Otro','otro@tracecore.test','x','cliente') RETURNING id");
  await bd.pool.query("INSERT INTO envios (codigo,cliente_id,ruta_id) VALUES ('AJENO-1',$1,$2)", [otro.id, RUTA1]);
  const r = await srv.peticion('GET', '/envios', { token: cli });
  assert.equal(r.status, 200);
  assert.ok(r.body.length >= 3);
  assert.ok(r.body.every((e) => e.cliente_id === CLIENTE));
  assert.ok(!r.body.some((e) => e.codigo === 'AJENO-1'));
  assert.equal((await srv.peticion('GET', '/envios/AJENO-1', { token: cli })).status, 404);
  assert.equal((await srv.peticion('GET', '/envios/AJENO-1', { token: sup })).status, 200);
});

test('AC-06 filtros por estado y rango de fechas', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  await bd.pool.query("UPDATE envios SET creado_en = '2026-01-10T12:00:00Z' WHERE codigo = 'TC-0001'");
  await bd.pool.query("UPDATE envios SET creado_en = '2026-02-10T12:00:00Z' WHERE codigo = 'TC-0003'");
  const porEstado = await srv.peticion('GET', '/envios?estado=ENTREGADO', { token: sup });
  assert.deepEqual(porEstado.body.map((e) => e.codigo), ['TC-0003']);
  const ambos = await srv.peticion('GET', '/envios?estado=EN_TRANSITO&desde=2026-01-01T00:00:00Z&hasta=2026-01-31T00:00:00Z', { token: sup });
  assert.deepEqual(ambos.body.map((e) => e.codigo), ['TC-0001']);
  const fuera = await srv.peticion('GET', '/envios?estado=EN_TRANSITO&desde=2026-03-01T00:00:00Z', { token: sup });
  assert.deepEqual(fuera.body, []);
  assert.equal((await srv.peticion('GET', '/envios?estado=INVENTADO', { token: sup })).status, 400);
  assert.equal((await srv.peticion('GET', '/envios?desde=ayer', { token: sup })).status, 400);
});

test('GET /envios se pagina (limite y desplazamiento) y valida los parámetros', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const pagina1 = await srv.peticion('GET', '/envios?limite=2', { token: sup });
  const pagina2 = await srv.peticion('GET', '/envios?limite=2&desplazamiento=2', { token: sup });
  assert.equal(pagina1.body.length, 2);
  assert.ok(pagina2.body.length >= 1);
  assert.ok(!pagina2.body.some((e) => pagina1.body.some((x) => x.codigo === e.codigo)));
  assert.equal((await srv.peticion('GET', '/envios?limite=9999', { token: sup })).status, 400);
});

test('GET /envios/{codigo}: detalle para operador y 404 si no existe', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const r = await srv.peticion('GET', '/envios/TC-0001', { token: ope });
  assert.equal(r.status, 200);
  assert.equal(r.body.estado, 'EN_TRANSITO');
  assert.equal((await srv.peticion('GET', '/envios/NOPE', { token: sup })).status, 404);
});

test('AC-53 operador y cliente reciben 403 en rutas de supervisor; sin token 401', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const cuerpo = { cliente_id: CLIENTE, ruta_id: RUTA1 };
  for (const token of [ope, cli]) {
    assert.equal((await srv.peticion('POST', '/envios', { token, cuerpo })).status, 403);
    assert.equal((await srv.peticion('POST', '/rutas', { token, cuerpo: { nombre: 'x', puntos: [] } })).status, 403);
  }
  assert.equal((await srv.peticion('GET', '/envios', { token: ope })).status, 403);
  assert.equal((await srv.peticion('POST', '/envios', { cuerpo })).status, 401);
});

const P = (n) => `10000000-0000-0000-0000-00000000000${n}`;

test('AC-56 BR-07: ruta con tramo > 150 km → 422 y no se guarda', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  // Pacífico (1) → Santiago (7): 179 km
  const r = await srv.peticion('POST', '/rutas', { token: sup, cuerpo: { nombre: 'Demasiado larga', puntos: [{ punto_control_id: P(2) }, { punto_control_id: P(7) }] } });
  assert.equal(r.status, 422); // cuerpo válido que viola una regla de negocio (business-rules.md: 400 vs 422)
  assert.equal(r.body.error.codigo, 'BR-07');
  const { rows } = await bd.pool.query("SELECT count(*)::int n FROM rutas WHERE nombre = 'Demasiado larga'");
  assert.equal(rows[0].n, 0);
});

test('AC-56 BR-07: ruta con tramos ≤ 150 km se crea con su trayecto', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const r = await srv.peticion('POST', '/rutas', { token: sup, cuerpo: { nombre: 'Colón corta', internacional: true, puntos: [{ punto_control_id: P(4), tiempo_estimado_min: 0 }, { punto_control_id: P(5), tiempo_estimado_min: 20 }, { punto_control_id: P(2), tiempo_estimado_min: 90 }] } });
  assert.equal(r.status, 201);
  const { rows } = await bd.pool.query('SELECT ST_NPoints(trayecto) n FROM rutas WHERE id = $1', [r.body.id]);
  assert.equal(rows[0].n, 3);
  const lista = await srv.peticion('GET', '/rutas', { token: ope });
  assert.ok(lista.body.some((x) => x.nombre === 'Colón corta' && x.puntos.length === 3));
});

test('rutas: punto inexistente o repetido → 400', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const r = await srv.peticion('POST', '/rutas', { token: sup, cuerpo: { nombre: 'Rep', puntos: [{ punto_control_id: P(4) }, { punto_control_id: P(4) }] } });
  assert.equal(r.status, 400);
  assert.equal((await srv.peticion('POST', '/rutas', { token: sup, cuerpo: { nombre: 'x', puntos: [{ punto_control_id: P(4) }] } })).status, 400);
});

test('el seed cumple BR-07: ningún tramo de sus rutas supera 150 km', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const { rows } = await bd.pool.query(
    `SELECT max(ST_DistanceSphere(pa.ubicacion, pb.ubicacion)) AS max_m
     FROM ruta_puntos a JOIN ruta_puntos b ON a.ruta_id = b.ruta_id AND b.orden = a.orden + 1
     JOIN puntos_control pa ON pa.id = a.punto_control_id JOIN puntos_control pb ON pb.id = b.punto_control_id`);
  assert.ok(rows[0].max_m <= 150_000, `tramo máximo ${rows[0].max_m} m`);
});

test('GET /puntos-control lista los puntos con lat/lng', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const r = await srv.peticion('GET', '/puntos-control', { token: ope });
  assert.equal(r.status, 200);
  assert.ok(r.body.length >= 10);
  assert.equal(typeof r.body[0].lat, 'number');
});
