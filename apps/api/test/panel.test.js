import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { cargarConfig } from '../src/config.js';
import { entregaDiaSchema, clienteSchema } from '@tracecore/shared';
import { crearBaseDePrueba, arrancar, tokenDe } from '../testing/db.js';

const RUTA1 = '20000000-0000-0000-0000-000000000001';
const CLI = '00000000-0000-0000-0000-000000000003';
const OPE = '00000000-0000-0000-0000-000000000002';
const PACIFICO = '10000000-0000-0000-0000-000000000002';
let bd, srv, sup, ope, cli;

before(async () => {
  bd = await crearBaseDePrueba();
  if (!bd) return;
  srv = await arrancar(createApp({ db: bd.pool, config: cargarConfig({ JWT_SECRET: 't' }) }));
  [sup, ope, cli] = await Promise.all(['supervisor', 'operador', 'cliente'].map((r) => tokenDe(srv.peticion, r)));
  await bd.pool.query('DELETE FROM envios');
});
after(async () => { await srv?.cerrar(); await bd?.cerrar(); });

/** Envío ENTREGADO hace `diasAtras` días (a las 12:00 de Panamá); la ETA es `etaHoras` horas respecto a la entrega. */
async function entrega(codigo, diasAtras, etaHoras) {
  const { rows: [{ ts }] } = await bd.pool.query(
    "SELECT ((date_trunc('day', now() AT TIME ZONE 'America/Panama') - make_interval(days => $1) + interval '12 hours') AT TIME ZONE 'America/Panama') AS ts", [diasAtras]);
  const { rows: [e] } = await bd.pool.query(
    "INSERT INTO envios (codigo, cliente_id, ruta_id, estado, eta) VALUES ($1,$2,$3,'ENTREGADO', $4::timestamptz + make_interval(hours => $5)) RETURNING id", [codigo, CLI, RUTA1, ts, etaHoras]);
  await bd.pool.query(
    `INSERT INTO eventos (envio_id, punto_control_id, operador_id, estado, ubicacion, registrado_en, recibido_en)
     VALUES ($1,$2,$3,'ENTREGADO',ST_SetSRID(ST_MakePoint(-79.6150,8.9740),4326),$4,$4)`, [e.id, PACIFICO, OPE, ts]);
}

test('AC-72 GET /clientes lista los clientes activos por nombre, sin datos sensibles', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const hash = (await bd.pool.query('SELECT password_hash FROM usuarios LIMIT 1')).rows[0].password_hash;
  await bd.pool.query("INSERT INTO usuarios (nombre,email,password_hash,rol,activo) VALUES ('Ana Cliente','ana@t.test',$1,'cliente',true),('Zoe Inactiva','zoe@t.test',$1,'cliente',false)", [hash]);
  const r = await srv.peticion('GET', '/clientes', { token: sup });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.map((c) => c.nombre), ['Ana Cliente', 'Cliente Demo']);
  for (const c of r.body) assert.ok(clienteSchema.safeParse(c).success);
  assert.ok(!JSON.stringify(r.body).includes('password'));
  assert.ok(!r.body.some((c) => c.email === 'zoe@t.test'), 'inactivos fuera');
  assert.ok(!r.body.some((c) => c.email.startsWith('supervisor') || c.email.startsWith('operador')), 'solo rol cliente');
});

test('AC-73 entregas por día: a tiempo vs tarde con ceros en días sin entregas', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  await entrega('E-1', 0, 1); // hoy, a tiempo (ETA 1 h después)
  await entrega('E-2', 0, -1); // hoy, tarde
  await entrega('E-3', 0, 2); // hoy, a tiempo
  await entrega('E-4', 2, -5); // hace 2 días, tarde
  await entrega('E-5', 10, 3); // fuera de la ventana de 7 días
  const r = await srv.peticion('GET', '/dashboards/entregas-por-dia?dias=7', { token: sup });
  assert.equal(r.status, 200);
  assert.equal(r.body.length, 7);
  for (const f of r.body) assert.ok(entregaDiaSchema.safeParse(f).success);
  const fechas = r.body.map((f) => f.fecha);
  assert.deepEqual(fechas, [...fechas].sort(), 'orden cronológico');
  assert.equal(new Set(fechas).size, 7);
  assert.deepEqual([r.body[6].a_tiempo, r.body[6].tarde], [2, 1]); // hoy
  assert.deepEqual([r.body[4].a_tiempo, r.body[4].tarde], [0, 1]); // hace 2 días
  assert.deepEqual(r.body.filter((_, i) => ![4, 6].includes(i)).map((f) => [f.a_tiempo, f.tarde]), [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]]);
  // con 14 días (por defecto) aparece la entrega de hace 10 días
  const larga = await srv.peticion('GET', '/dashboards/entregas-por-dia', { token: sup });
  assert.equal(larga.body.length, 14);
  assert.deepEqual([larga.body[3].a_tiempo, larga.body[3].tarde], [1, 0]);
});

test('AC-73 las entregas sin ETA no cuentan y dias fuera de rango → 400', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const antes = (await srv.peticion('GET', '/dashboards/entregas-por-dia?dias=1', { token: sup })).body[0];
  const { rows: [e] } = await bd.pool.query("INSERT INTO envios (codigo, cliente_id, ruta_id, estado, eta) VALUES ('SIN-ETA',$1,$2,'ENTREGADO',NULL) RETURNING id", [CLI, RUTA1]);
  await bd.pool.query("INSERT INTO eventos (envio_id, punto_control_id, operador_id, estado, ubicacion, registrado_en) VALUES ($1,$2,$3,'ENTREGADO',ST_SetSRID(ST_MakePoint(-79.6,8.97),4326), now())", [e.id, PACIFICO, OPE]);
  const despues = (await srv.peticion('GET', '/dashboards/entregas-por-dia?dias=1', { token: sup })).body[0];
  assert.deepEqual(despues, antes);
  for (const dias of [0, 91, 'x']) assert.equal((await srv.peticion('GET', `/dashboards/entregas-por-dia?dias=${dias}`, { token: sup })).status, 400);
});

test('AC-53 operador y cliente → 403 en /clientes y /dashboards/entregas-por-dia; sin token → 401', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  for (const token of [ope, cli]) {
    for (const ruta of ['/clientes', '/dashboards/entregas-por-dia']) assert.equal((await srv.peticion('GET', ruta, { token })).status, 403);
  }
  assert.equal((await srv.peticion('GET', '/clientes')).status, 401);
});
