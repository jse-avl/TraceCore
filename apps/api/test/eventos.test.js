import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.js';
import { cargarConfig } from '../src/config.js';
import { crearBaseDePrueba, arrancar, tokenDe } from '../testing/db.js';

const PT = { balboa: '10000000-0000-0000-0000-000000000001', aduana: '10000000-0000-0000-0000-000000000003', entrega: '10000000-0000-0000-0000-000000000008', fz: '10000000-0000-0000-0000-000000000005' };
const UB = { balboa: { lat: 8.9586, lng: -79.5662 }, aduana: { lat: 9.0714, lng: -79.3835 }, entrega: { lat: 8.9824, lng: -79.5199 } };
const CLIENTE = '00000000-0000-0000-0000-000000000003';
const RUTA2 = '20000000-0000-0000-0000-000000000002';
const MIN = 60_000;
let bd, srv, sup, ope, cli, ahora, bus, n = 0;

before(async () => {
  bd = await crearBaseDePrueba();
  if (!bd) return;
  bus = new EventEmitter();
  ahora = new Date();
  srv = await arrancar(createApp({ db: bd.pool, config: cargarConfig({ JWT_SECRET: 't' }), bus, reloj: () => ahora }));
  [sup, ope, cli] = await Promise.all(['supervisor', 'operador', 'cliente'].map((r) => tokenDe(srv.peticion, r)));
});
after(async () => { await srv?.cerrar(); await bd?.cerrar(); });

/** Crea un envío CREADO en la ruta 2 (Balboa → Aduana → Entrega, internacional) y devuelve su código. */
async function nuevoEnvio(ruta = RUTA2) {
  const codigo = `EV-${++n}-${Math.random().toString(36).slice(2, 6)}`;
  await bd.pool.query('INSERT INTO envios (codigo, cliente_id, ruta_id) VALUES ($1,$2,$3)', [codigo, CLIENTE, ruta]);
  return codigo;
}
const cuerpo = (estado, punto, extra = {}) => ({ estado, punto_control_id: PT[punto], ubicacion: { ...UB[punto], precision_m: 10 }, ...extra });
const postEvento = (codigo, body, token = ope) => srv.peticion('POST', `/envios/${codigo}/eventos`, { token, cuerpo: body });
const contar = async (tabla, codigo) => (await bd.pool.query(`SELECT count(*)::int n FROM ${tabla} t JOIN envios e ON e.id = t.envio_id WHERE e.codigo = $1`, [codigo])).rows[0].n;
const avanzar = (min) => { ahora = new Date(ahora.getTime() + min * MIN); };

test('AC-07 flujo completo: cada evento válido da 201, actualiza el estado y queda en el historial', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio();
  const pasos = [
    ['RECOLECTADO', 'balboa', 0], ['EN_TRANSITO', 'balboa', 10], ['EN_ADUANA', 'aduana', 60],
    ['EN_DISTRIBUCION', 'entrega', 30], ['ENTREGADO', 'entrega', 20],
  ];
  for (const [i, [estado, punto, min]] of pasos.entries()) {
    avanzar(min);
    const r = await postEvento(codigo, cuerpo(estado, punto));
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.equal(r.body.evento.estado, estado);
    assert.equal(r.body.evento.punto_control_id, PT[punto]);
    assert.ok(r.body.evento.id);
    const envio = await srv.peticion('GET', `/envios/${codigo}`, { token: sup });
    assert.equal(envio.body.estado, estado);
    assert.equal(await contar('eventos', codigo), i + 1);
  }
  // BR-03: cerrado
  avanzar(10);
  const cerrado = await postEvento(codigo, cuerpo('ENTREGADO', 'entrega'));
  assert.equal(cerrado.status, 422);
  assert.equal(cerrado.body.error.codigo, 'BR-03');
  assert.equal(await contar('eventos', codigo), 5);
});

test('AC-08 cuerpo inválido → 400 con el detalle de los campos', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio();
  const r = await postEvento(codigo, { estado: 'VOLANDO', punto_control_id: PT.balboa, ubicacion: { lat: 120, lng: -79 } });
  assert.equal(r.status, 400);
  const campos = r.body.error.detalle.map((d) => d.campo);
  assert.ok(campos.includes('estado'));
  assert.ok(campos.includes('ubicacion.lat'));
  assert.equal(await contar('eventos', codigo), 0);
  assert.equal(await contar('alertas', codigo), 0);
});

test('AC-09 evento duplicado en < 60 s → 200 con el existente; pasados 60 s lo rechaza BR-02', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio();
  const primero = await postEvento(codigo, cuerpo('RECOLECTADO', 'balboa'));
  assert.equal(primero.status, 201);
  avanzar(0.5);
  const repetido = await postEvento(codigo, cuerpo('RECOLECTADO', 'balboa'));
  assert.equal(repetido.status, 200);
  assert.equal(repetido.body.duplicado, true);
  assert.equal(repetido.body.evento.id, primero.body.evento.id);
  assert.equal(await contar('eventos', codigo), 1);
  avanzar(1);
  const tarde = await postEvento(codigo, cuerpo('RECOLECTADO', 'balboa'));
  assert.equal(tarde.status, 422);
  assert.equal(tarde.body.error.codigo, 'BR-02');
});

test('AC-09 reenvíos simultáneos del mismo evento crean uno solo', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio();
  const rs = await Promise.all(Array.from({ length: 8 }, () => postEvento(codigo, cuerpo('RECOLECTADO', 'balboa'))));
  assert.equal(rs.filter((r) => r.status === 201).length, 1);
  assert.equal(rs.filter((r) => r.status === 200).length, 7);
  assert.equal(await contar('eventos', codigo), 1);
});

test('AC-54 un cliente no puede registrar eventos: 403 y no se crea evento ni alerta', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio();
  const r = await postEvento(codigo, cuerpo('RECOLECTADO', 'balboa'), cli);
  assert.equal(r.status, 403);
  assert.equal((await postEvento(codigo, cuerpo('RECOLECTADO', 'balboa'), cli)).status, 403);
  assert.equal(await contar('eventos', codigo), 0);
  assert.equal(await contar('alertas', codigo), 0);
  assert.equal((await srv.peticion('POST', `/envios/${codigo}/eventos`, { cuerpo: cuerpo('RECOLECTADO', 'balboa') })).status, 401);
});

test('punto de control inexistente → 404 sin alerta; el esquema (400) se valida antes que el envío (404)', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio();
  const r = await postEvento(codigo, { ...cuerpo('RECOLECTADO', 'balboa'), punto_control_id: '99999999-0000-0000-0000-000000000000' });
  assert.equal(r.status, 404);
  assert.equal(await contar('alertas', codigo), 0);
  assert.equal((await postEvento('NO-EXISTE', { estado: 'X' })).status, 400); // 400 antes que 404
});

test('el supervisor también puede registrar eventos', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio();
  assert.equal((await postEvento(codigo, cuerpo('RECOLECTADO', 'balboa'), sup)).status, 201);
});

test('envío inexistente → 404', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  assert.equal((await postEvento('NO-EXISTE', cuerpo('RECOLECTADO', 'balboa'))).status, 404);
});

test('AC-55 punto de control inactivo → 403 BR-15, sin historial y sin alerta de negocio', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio();
  await bd.pool.query('UPDATE puntos_control SET activo = false WHERE id = $1', [PT.balboa]);
  try {
    const r = await postEvento(codigo, cuerpo('RECOLECTADO', 'balboa'));
    assert.equal(r.status, 403);
    assert.equal(r.body.error.codigo, 'BR-15');
    assert.equal(await contar('eventos', codigo), 0);
    assert.equal(await contar('alertas', codigo), 0);
  } finally {
    await bd.pool.query('UPDATE puntos_control SET activo = true WHERE id = $1', [PT.balboa]);
  }
});

test('AC-10 y AC-47 rechazo BR-01: 422, sin historial y alerta INCONSISTENCIA con regla y severidad', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio();
  const r = await postEvento(codigo, cuerpo('ENTREGADO', 'entrega'));
  assert.equal(r.status, 422);
  assert.equal(r.body.error.codigo, 'BR-01');
  assert.ok(r.body.error.mensaje.includes('ENTREGADO'));
  assert.equal(await contar('eventos', codigo), 0);
  const { rows } = await bd.pool.query('SELECT a.* FROM alertas a JOIN envios e ON e.id = a.envio_id WHERE e.codigo = $1', [codigo]);
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].tipo, rows[0].regla, rows[0].severidad, rows[0].evento_id, rows[0].estado], ['INCONSISTENCIA', 'BR-01', 'media', null, 'abierta']);
  assert.equal(r.body.error.alerta_id, rows[0].id);
  assert.equal((await srv.peticion('GET', `/envios/${codigo}`, { token: sup })).body.estado, 'CREADO');
});

test('AC-11 y AC-59 BR-04 y BR-05 rechazan y crean alerta INCONSISTENCIA', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio();
  const futuro = await postEvento(codigo, cuerpo('RECOLECTADO', 'balboa', { registrado_en: new Date(ahora.getTime() + 10 * MIN).toISOString() }));
  assert.equal(futuro.body.error.codigo, 'BR-04');
  const viejo = await postEvento(codigo, cuerpo('RECOLECTADO', 'balboa', { registrado_en: new Date(ahora.getTime() - 25 * 60 * MIN).toISOString() }));
  assert.equal(viejo.body.error.codigo, 'BR-05');
  const { rows } = await bd.pool.query('SELECT regla, tipo FROM alertas a JOIN envios e ON e.id = a.envio_id WHERE e.codigo = $1 ORDER BY regla', [codigo]);
  assert.deepEqual(rows, [{ regla: 'BR-04', tipo: 'INCONSISTENCIA' }, { regla: 'BR-05', tipo: 'INCONSISTENCIA' }]);
});

test('AC-12 BR-08 y BR-10 rechazan con INCONSISTENCIA', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio();
  const lejos = await postEvento(codigo, { ...cuerpo('RECOLECTADO', 'balboa'), ubicacion: { lat: UB.balboa.lat + 0.0108, lng: UB.balboa.lng, precision_m: 10 } });
  assert.equal(lejos.body.error.codigo, 'BR-08');
  const impreciso = await postEvento(codigo, { ...cuerpo('RECOLECTADO', 'balboa'), ubicacion: { ...UB.balboa, precision_m: 150 } });
  assert.equal(impreciso.body.error.codigo, 'BR-10');
  assert.equal(await contar('alertas', codigo), 2);
});

test('AC-14 BR-11: punto fuera de la ruta → 422 y alerta DESVIO', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio();
  const r = await postEvento(codigo, { estado: 'RECOLECTADO', punto_control_id: PT.fz, ubicacion: { lat: 9.3550, lng: -79.8960, precision_m: 10 } });
  assert.equal(r.body.error.codigo, 'BR-11');
  const { rows } = await bd.pool.query('SELECT tipo, severidad FROM alertas a JOIN envios e ON e.id = a.envio_id WHERE e.codigo = $1', [codigo]);
  assert.deepEqual(rows, [{ tipo: 'DESVIO', severidad: 'alta' }]);
});

test('AC-13 y AC-60 BR-09 / BR-14: velocidad imposible rechaza', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio();
  assert.equal((await postEvento(codigo, cuerpo('RECOLECTADO', 'balboa'))).status, 201);
  avanzar(1);
  assert.equal((await postEvento(codigo, cuerpo('EN_TRANSITO', 'balboa'))).status, 201);
  avanzar(5); // 23,6 km en 5 min = 283 km/h
  const r = await postEvento(codigo, cuerpo('EN_ADUANA', 'aduana'));
  assert.equal(r.status, 422);
  assert.equal(r.body.error.codigo, 'BR-09');
});

test('AC-15 BR-06: el retraso se acepta (201), llega en `avisos` y queda como alerta ligada al evento', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio();
  await postEvento(codigo, cuerpo('RECOLECTADO', 'balboa'));
  avanzar(1);
  await postEvento(codigo, cuerpo('EN_TRANSITO', 'balboa'));
  avanzar(300); // estimado 90 min × 1,5 = 135 min
  const r = await postEvento(codigo, cuerpo('EN_ADUANA', 'aduana'));
  assert.equal(r.status, 201);
  assert.equal(r.body.avisos.length, 1);
  assert.deepEqual([r.body.avisos[0].regla, r.body.avisos[0].tipo, r.body.avisos[0].severidad], ['BR-06', 'RETRASO', 'alta']);
  const { rows } = await bd.pool.query('SELECT evento_id FROM alertas WHERE id = $1', [r.body.avisos[0].id]);
  assert.equal(rows[0].evento_id, r.body.evento.id);
});

test('el bus emite evento.registrado, envio.estado_cambiado y alerta.creada solo tras confirmar', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio();
  const visto = [];
  const escuchar = (nombre) => bus.on(nombre, (p) => visto.push([nombre, p]));
  ['evento.registrado', 'envio.estado_cambiado', 'alerta.creada'].forEach(escuchar);
  try {
    await postEvento(codigo, cuerpo('RECOLECTADO', 'balboa'));
    assert.deepEqual(visto.map(([nombre]) => nombre), ['evento.registrado', 'envio.estado_cambiado']);
    assert.equal(visto[0][1].envio.codigo, codigo);
    assert.equal(visto[1][1].estado, 'RECOLECTADO');
    visto.length = 0;
    await postEvento(codigo, cuerpo('ENTREGADO', 'entrega')); // rechazado
    assert.deepEqual(visto.map(([nombre]) => nombre), ['alerta.creada']);
    visto.length = 0;
    await postEvento(codigo, cuerpo('RECOLECTADO', 'balboa')); // duplicado
    assert.deepEqual(visto, []);
  } finally {
    bus.removeAllListeners();
  }
});

test('AC-61 (estático) solo el servicio de eventos escribe en la tabla eventos', async () => {
  const { readdirSync, readFileSync, statSync } = await import('node:fs');
  const { join } = await import('node:path');
  const raiz = new URL('../src/', import.meta.url);
  const archivos = [];
  const recorrer = (dir) => readdirSync(dir).forEach((f) => { const p = join(dir, f); statSync(p).isDirectory() ? recorrer(p) : archivos.push(p); });
  recorrer(fileURLToPath(raiz));
  const escritores = archivos.filter((f) => /\b(INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+eventos\b/i.test(readFileSync(f, 'utf8')));
  assert.deepEqual(escritores.map((f) => f.replace(/\\/g, '/').split('/src/')[1]), ['eventos/service.js']);
});
