import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { cargarConfig } from '../src/config.js';
import { crearBaseDePrueba, arrancar, tokenDe } from '../testing/db.js';

const RUTA1 = '20000000-0000-0000-0000-000000000001';
const CLI = '00000000-0000-0000-0000-000000000003';
const OPE = '00000000-0000-0000-0000-000000000002';
const P = { cristobal: '10000000-0000-0000-0000-000000000004', fz: '10000000-0000-0000-0000-000000000005', pacifico: '10000000-0000-0000-0000-000000000002' };
const T0 = '2026-06-01T08:00:00Z';
let bd, srv, sup, ope, cli;

/** Inserta un envío con eventos en minutos relativos a T0: [estado, punto, minutos]. */
async function envio(codigo, estado, eta, eventos = []) {
  const { rows: [e] } = await bd.pool.query('INSERT INTO envios (codigo, cliente_id, ruta_id, estado, eta) VALUES ($1,$2,$3,$4,$5) RETURNING id', [codigo, CLI, RUTA1, estado, eta]);
  for (const [st, p, min] of eventos) {
    await bd.pool.query(
      `INSERT INTO eventos (envio_id, punto_control_id, operador_id, estado, ubicacion, registrado_en, recibido_en)
       VALUES ($1,$2,$3,$4,ST_SetSRID(ST_MakePoint(-79.9,9.35),4326), $5::timestamptz + make_interval(mins => $6), $5::timestamptz + make_interval(mins => $6))`,
      [e.id, P[p], OPE, st, T0, min]);
  }
  return e.id;
}

before(async () => {
  bd = await crearBaseDePrueba();
  if (!bd) return;
  srv = await arrancar(createApp({ db: bd.pool, config: cargarConfig({ JWT_SECRET: 't' }) }));
  [sup, ope, cli] = await Promise.all(['supervisor', 'operador', 'cliente'].map((r) => tokenDe(srv.peticion, r)));
  await bd.pool.query('DELETE FROM envios'); // parte de cero: los datos del seed dependen de now()
});
after(async () => { await srv?.cerrar(); await bd?.cerrar(); });

test('AC-31 resumen sin datos: ceros y entregas a tiempo null', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const r = await srv.peticion('GET', '/dashboards/resumen', { token: sup });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { envios_activos: 0, alertas_abiertas: 0, entregas_a_tiempo_pct: null });
});

test('AC-31 resumen coherente con los datos: activos, % a tiempo y alertas abiertas', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const eta = '2026-06-01T12:00:00Z'; // T0 + 4 h
  const e1 = await envio('D-1', 'EN_TRANSITO', eta, [['RECOLECTADO', 'cristobal', 0]]);
  await envio('D-2', 'CREADO', eta);
  await envio('D-3', 'ENTREGADO', eta, [['ENTREGADO', 'pacifico', 200]]); // a tiempo (3 h 20)
  await envio('D-4', 'ENTREGADO', eta, [['ENTREGADO', 'pacifico', 300]]); // tarde (5 h)
  await envio('D-5', 'ENTREGADO', eta, [['ENTREGADO', 'pacifico', 240]]); // exactamente en la ETA: a tiempo
  await envio('D-6', 'ENTREGADO', null, [['ENTREGADO', 'pacifico', 10]]); // sin ETA: no cuenta
  for (const estado of ['abierta', 'abierta', 'reconocida', 'resuelta']) {
    await bd.pool.query("INSERT INTO alertas (envio_id, tipo, severidad, regla, mensaje, estado) VALUES ($1,'RETRASO','media','BR-06','x',$2)", [e1, estado]);
  }
  const r = await srv.peticion('GET', '/dashboards/resumen', { token: sup });
  assert.equal(r.body.envios_activos, 2);
  assert.equal(r.body.entregas_a_tiempo_pct, 66.7); // 2 de 3 entregas con ETA
  assert.equal(r.body.alertas_abiertas, 2);
});

test('AC-32 demoras por punto de control ordenadas de mayor a menor', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  await bd.pool.query('DELETE FROM envios');
  // Ruta 1: FZ estimado 60 min, Pacífico 120 min.
  await envio('M-1', 'EN_TRANSITO', null, [['RECOLECTADO', 'cristobal', 0], ['EN_TRANSITO', 'fz', 90], ['EN_TRANSITO', 'pacifico', 270]]); // FZ +30, Pacífico +60
  await envio('M-2', 'EN_TRANSITO', null, [['RECOLECTADO', 'cristobal', 0], ['EN_TRANSITO', 'fz', 60], ['EN_TRANSITO', 'pacifico', 300]]); // FZ 0, Pacífico +120 (tramo de 240 min vs 120)
  await envio('M-3', 'EN_TRANSITO', null, [['RECOLECTADO', 'cristobal', 0], ['EN_TRANSITO', 'fz', 30]]); // adelantado: no resta (0)
  const r = await srv.peticion('GET', '/dashboards/demoras', { token: sup });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.map((d) => [d.codigo, d.demora_min_promedio, d.llegadas]), [['PTY-PACIFICO', 90, 2], ['COL-FZ', 10, 3]]);
  assert.equal(r.body[0].punto_control, 'Centro de distribución Panamá Pacífico');
  const demoras = r.body.map((d) => d.demora_min_promedio);
  assert.deepEqual(demoras, [...demoras].sort((a, b) => b - a));
});

test('AC-32 demoras acepta rango desde/hasta y rechaza rangos inválidos', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  await bd.pool.query('DELETE FROM envios');
  await envio('M-1', 'EN_TRANSITO', null, [['RECOLECTADO', 'cristobal', 0], ['EN_TRANSITO', 'fz', 90]]);
  const futuro = new Date(Date.now() + 86400e3).toISOString();
  const pasado = new Date(Date.now() - 365 * 86400e3).toISOString();
  assert.equal((await srv.peticion('GET', `/dashboards/demoras?desde=${encodeURIComponent(pasado)}`, { token: sup })).body.length, 1);
  assert.deepEqual((await srv.peticion('GET', `/dashboards/demoras?desde=${encodeURIComponent(futuro)}`, { token: sup })).body, []);
  assert.equal((await srv.peticion('GET', `/dashboards/demoras?desde=${encodeURIComponent(futuro)}&hasta=${encodeURIComponent(pasado)}`, { token: sup })).status, 400);
  assert.equal((await srv.peticion('GET', '/dashboards/demoras?desde=no-es-fecha', { token: sup })).status, 400);
});

test('AC-32 sin eventos la lista está vacía', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  await bd.pool.query('DELETE FROM envios');
  assert.deepEqual((await srv.peticion('GET', '/dashboards/demoras', { token: sup })).body, []);
});

test('AC-53 operador y cliente → 403 en /dashboards/*; sin token → 401', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  for (const token of [ope, cli]) {
    for (const ruta of ['/dashboards/resumen', '/dashboards/demoras']) assert.equal((await srv.peticion('GET', ruta, { token })).status, 403);
  }
  assert.equal((await srv.peticion('GET', '/dashboards/resumen')).status, 401);
});
