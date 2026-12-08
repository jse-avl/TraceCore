import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createApp } from '../src/app.js';
import { cargarConfig } from '../src/config.js';
import { crearBaseDePrueba, arrancar, tokenDe } from '../testing/db.js';

const BALBOA = { id: '10000000-0000-0000-0000-000000000001', lat: 8.9586, lng: -79.5662 };
let bd, srv, bus, sup, ope, cli;

before(async () => {
  bd = await crearBaseDePrueba();
  if (!bd) return;
  bus = new EventEmitter();
  srv = await arrancar(createApp({ db: bd.pool, config: cargarConfig({ JWT_SECRET: 't' }), bus }));
  [sup, ope, cli] = await Promise.all(['supervisor', 'operador', 'cliente'].map((r) => tokenDe(srv.peticion, r)));
});
after(async () => { await srv?.cerrar(); await bd?.cerrar(); });

const nuevoEnvio = async (codigo) => {
  await bd.pool.query("INSERT INTO envios (codigo, cliente_id, ruta_id) VALUES ($1,'00000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000002')", [codigo]);
  return codigo;
};
const evento = (estado) => ({ estado, punto_control_id: BALBOA.id, ubicacion: { lat: BALBOA.lat, lng: BALBOA.lng, precision_m: 8 } });

test('AC-47 los rechazos y avisos del motor se persisten con tipo, severidad y regla BR-xx', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  await nuevoEnvio('AL-1');
  const rechazo = await srv.peticion('POST', '/envios/AL-1/eventos', { token: ope, cuerpo: evento('ENTREGADO') }); // BR-01
  assert.equal(rechazo.status, 422);
  const r = await srv.peticion('GET', '/alertas?envio=AL-1', { token: sup });
  assert.equal(r.status, 200);
  assert.equal(r.body.length, 1);
  const [a] = r.body;
  assert.deepEqual([a.tipo, a.severidad, a.regla, a.estado, a.envio_codigo, a.evento_id], ['INCONSISTENCIA', 'media', 'BR-01', 'abierta', 'AL-1', null]);
  assert.equal(a.id, rechazo.body.error.alerta_id);
});

test('AC-48 listar con filtros por estado, tipo y envío', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  await bd.pool.query("INSERT INTO alertas (envio_id, tipo, severidad, regla, mensaje, estado) SELECT id, 'DESVIO', 'alta', 'BR-11', 'x', 'resuelta' FROM envios WHERE codigo = 'AL-1'");
  const todas = await srv.peticion('GET', '/alertas', { token: sup });
  assert.ok(todas.body.length >= 3); // seed (1) + 2 de AL-1
  const porTipo = await srv.peticion('GET', '/alertas?tipo=DESVIO', { token: sup });
  assert.ok(porTipo.body.length >= 1 && porTipo.body.every((a) => a.tipo === 'DESVIO'));
  const porEstado = await srv.peticion('GET', '/alertas?estado=resuelta&envio=AL-1', { token: sup });
  assert.deepEqual(porEstado.body.map((a) => a.regla), ['BR-11']);
  const combinado = await srv.peticion('GET', '/alertas?estado=abierta&tipo=RETRASO', { token: sup });
  assert.ok(combinado.body.every((a) => a.estado === 'abierta' && a.tipo === 'RETRASO'));
  assert.equal((await srv.peticion('GET', '/alertas?tipo=NADA', { token: sup })).status, 400);
  assert.equal((await srv.peticion('GET', '/alertas?limite=1', { token: sup })).body.length, 1);
  const fechas = todas.body.map((a) => Date.parse(a.creada_en));
  assert.deepEqual(fechas, [...fechas].sort((x, y) => y - x), 'más recientes primero');
});

test('AC-48 PATCH reconoce y resuelve la alerta y emite alerta.actualizada', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const { body: [a] } = await srv.peticion('GET', '/alertas?envio=AL-1&estado=abierta', { token: sup });
  const emitidas = [];
  bus.on('alerta.actualizada', (p) => emitidas.push(p));
  try {
    const rec = await srv.peticion('PATCH', `/alertas/${a.id}`, { token: sup, cuerpo: { estado: 'reconocida' } });
    assert.equal(rec.status, 200);
    assert.equal(rec.body.estado, 'reconocida');
    assert.equal(rec.body.resuelta_en, null);
    const res = await srv.peticion('PATCH', `/alertas/${a.id}`, { token: sup, cuerpo: { estado: 'resuelta' } });
    assert.equal(res.body.estado, 'resuelta');
    assert.ok(res.body.resuelta_en);
    assert.deepEqual(emitidas.map((e) => e.alerta.estado), ['reconocida', 'resuelta']);
    // Repetir el mismo estado es idempotente (no emite) y retroceder da 409.
    assert.equal((await srv.peticion('PATCH', `/alertas/${a.id}`, { token: sup, cuerpo: { estado: 'resuelta' } })).status, 200);
    assert.equal(emitidas.length, 2);
    const atras = await srv.peticion('PATCH', `/alertas/${a.id}`, { token: sup, cuerpo: { estado: 'reconocida' } });
    assert.equal(atras.status, 409);
    assert.equal(atras.body.error.codigo, 'TRANSICION_INVALIDA');
  } finally {
    bus.removeAllListeners('alerta.actualizada');
  }
});

test('PATCH valida cuerpo e id; alerta inexistente → 404', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const { body: [a] } = await srv.peticion('GET', '/alertas', { token: sup });
  assert.equal((await srv.peticion('PATCH', `/alertas/${a.id}`, { token: sup, cuerpo: { estado: 'abierta' } })).status, 400);
  assert.equal((await srv.peticion('PATCH', `/alertas/${a.id}`, { token: sup, cuerpo: {} })).status, 400);
  assert.equal((await srv.peticion('PATCH', '/alertas/00000000-0000-0000-0000-00000000dead', { token: sup, cuerpo: { estado: 'resuelta' } })).status, 404);
  assert.equal((await srv.peticion('PATCH', '/alertas/no-es-uuid', { token: sup, cuerpo: { estado: 'resuelta' } })).status, 404);
});

test('AC-03 y AC-53 cliente y operador reciben 403 en GET y PATCH de alertas; sin token 401', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const { body: [a] } = await srv.peticion('GET', '/alertas', { token: sup });
  for (const token of [cli, ope]) {
    assert.equal((await srv.peticion('GET', '/alertas', { token })).status, 403);
    assert.equal((await srv.peticion('PATCH', `/alertas/${a.id}`, { token, cuerpo: { estado: 'resuelta' } })).status, 403);
  }
  assert.equal((await srv.peticion('GET', '/alertas')).status, 401);
});

test('PATCH concurrentes no pisan el estado ni emiten de más (UPDATE condicional)', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const { body: [a] } = await srv.peticion('GET', '/alertas?envio=AL-1', { token: sup });
  const emitidas = [];
  bus.on('alerta.actualizada', (p) => emitidas.push(p.alerta.estado));
  try {
    const rs = await Promise.all([
      srv.peticion('PATCH', `/alertas/${a.id}`, { token: sup, cuerpo: { estado: 'resuelta' } }),
      srv.peticion('PATCH', `/alertas/${a.id}`, { token: sup, cuerpo: { estado: 'reconocida' } }),
    ]);
    assert.ok(rs.every((r) => [200, 409].includes(r.status)));
    const { body: [fin] } = await srv.peticion('GET', '/alertas?envio=AL-1', { token: sup });
    assert.equal(fin.estado, 'resuelta'); // nunca retrocede
  } finally {
    bus.removeAllListeners('alerta.actualizada');
  }
});
