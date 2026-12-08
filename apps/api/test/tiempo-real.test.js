import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createApp } from '../src/app.js';
import { cargarConfig, parsearOrigenes } from '../src/config.js';
import jwt from 'jsonwebtoken';
import { crearTiempoReal } from '../src/tiempo-real.js';
import { crearBaseDePrueba, arrancarConSocket, tokenDe } from '../testing/db.js';

const BALBOA = { id: '10000000-0000-0000-0000-000000000001', lat: 8.9586, lng: -79.5662 };
const ADUANA = { id: '10000000-0000-0000-0000-000000000003', lat: 9.0714, lng: -79.3835 };
const ENTREGA = { id: '10000000-0000-0000-0000-000000000008', lat: 8.9824, lng: -79.5199 };
const CLIENTE_A = '00000000-0000-0000-0000-000000000003';
const RUTA2 = '20000000-0000-0000-0000-000000000002';
const config = cargarConfig({ JWT_SECRET: 't' });
let bd, srv, bus, sup, cliA, cliB, ope, n = 0;
let desfase = 0; // permite adelantar el reloj de la API sin esperar
const reloj = () => new Date(Date.now() + desfase);

before(async () => {
  bd = await crearBaseDePrueba();
  if (!bd) return;
  bus = new EventEmitter();
  srv = await arrancarConSocket({ crearApp: () => createApp({ db: bd.pool, config, bus, reloj }), crearTiempoReal, bus, db: bd.pool, config, ahora: reloj });
  await bd.pool.query("INSERT INTO usuarios (id,nombre,email,password_hash,rol) VALUES ('00000000-0000-0000-0000-0000000000b2','Cliente B','b@tracecore.test',(SELECT password_hash FROM usuarios WHERE rol='cliente' LIMIT 1),'cliente')");
  [sup, cliA, ope] = await Promise.all(['supervisor', 'cliente', 'operador'].map((r) => tokenDe(srv.peticion, r)));
  const login = await srv.peticion('POST', '/auth/login', { cuerpo: { email: 'b@tracecore.test', password: 'tracecore123' } });
  cliB = login.body.token;
});
after(async () => { await srv?.cerrar(); await bd?.cerrar(); });

async function nuevoEnvio(cliente = CLIENTE_A) {
  const codigo = `RT-${++n}-${Math.random().toString(36).slice(2, 6)}`;
  await bd.pool.query('INSERT INTO envios (codigo, cliente_id, ruta_id) VALUES ($1,$2,$3)', [codigo, cliente, RUTA2]);
  return codigo;
}
const eventoBody = (estado = 'RECOLECTADO') => ({ estado, punto_control_id: BALBOA.id, ubicacion: { lat: BALBOA.lat, lng: BALBOA.lng, precision_m: 8 } });
const suscribir = (s, codigo) => new Promise((res) => s.emit('suscribir', { codigo }, res));
/** Resuelve con el primer mensaje `nombre` o con `null` si no llega nada en `ms`. */
const esperar = (s, nombre, ms = 3000) => new Promise((res) => {
  const t = setTimeout(() => { s.off(nombre, f); res(null); }, ms);
  const f = (p) => { clearTimeout(t); res(p); };
  s.once(nombre, f);
});

test('la conexión sin token o con token inválido es rechazada', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  await assert.rejects(srv.conectar(''), /NO_AUTENTICADO/);
  await assert.rejects(srv.conectar('basura'), /NO_AUTENTICADO/);
  const s = await srv.conectar(cliA);
  assert.ok(s.connected);
});

test('el cliente dueño se suscribe y recibe evento.registrado y envio.estado_cambiado', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio();
  const s = await srv.conectar(cliA);
  assert.deepEqual(await suscribir(s, codigo), { ok: true, sala: `envio:${codigo}` });
  const ev = esperar(s, 'evento.registrado');
  const cambio = esperar(s, 'envio.estado_cambiado');
  const r = await srv.peticion('POST', `/envios/${codigo}/eventos`, { token: ope, cuerpo: eventoBody() });
  assert.equal(r.status, 201);
  const [e, c] = await Promise.all([ev, cambio]);
  assert.equal(e.envio.codigo, codigo);
  assert.equal(e.evento.id, r.body.evento.id);
  assert.ok(e.emitido_en);
  assert.deepEqual([c.codigo, c.estado], [codigo, 'RECOLECTADO']);
});

test('AC-20 un cliente no puede suscribirse al envío de otro y no recibe sus eventos', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio(CLIENTE_A);
  const intruso = await srv.conectar(cliB);
  const resp = await suscribir(intruso, codigo);
  assert.equal(resp.ok, false);
  assert.equal(resp.error.codigo, 'NO_ENCONTRADO');
  assert.deepEqual((await suscribir(intruso, 'NO-EXISTE')).error, resp.error); // no revela si existe
  const espia = esperar(intruso, 'evento.registrado', 600);
  const alerta = esperar(intruso, 'alerta.creada', 600);
  await srv.peticion('POST', `/envios/${codigo}/eventos`, { token: ope, cuerpo: eventoBody() });
  await srv.peticion('POST', `/envios/${codigo}/eventos`, { token: ope, cuerpo: { ...eventoBody('ENTREGADO') } }); // rechazado → alerta
  assert.equal(await espia, null);
  assert.equal(await alerta, null);
});

test('operador y entradas inválidas no pueden suscribirse', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio();
  const o = await srv.conectar(ope);
  assert.equal((await suscribir(o, codigo)).error.codigo, 'PROHIBIDO');
  const c = await srv.conectar(cliA);
  assert.equal((await suscribir(c, undefined)).error.codigo, 'CUERPO_INVALIDO');
});

test('el supervisor recibe en la sala supervision todos los eventos y alertas, sin suscribirse', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio();
  const s = await srv.conectar(sup);
  const ev = esperar(s, 'evento.registrado');
  await srv.peticion('POST', `/envios/${codigo}/eventos`, { token: ope, cuerpo: eventoBody() });
  assert.equal((await ev).envio.codigo, codigo);
  const alerta = esperar(s, 'alerta.creada');
  await srv.peticion('POST', `/envios/${codigo}/eventos`, { token: ope, cuerpo: eventoBody('ENTREGADO') });
  const a = await alerta;
  assert.equal(a.alerta.regla, 'BR-01');
});

test('alerta.actualizada solo llega a supervisión', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const s = await srv.conectar(sup);
  const c = await srv.conectar(cliA);
  const paraSup = esperar(s, 'alerta.actualizada');
  const paraCli = esperar(c, 'alerta.actualizada', 500);
  bus.emit('alerta.actualizada', { alerta: { id: 'x', estado: 'reconocida' } });
  assert.equal((await paraSup).alerta.estado, 'reconocida');
  assert.equal(await paraCli, null);
});

test('desuscribir deja de recibir eventos', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio();
  const s = await srv.conectar(cliA);
  await suscribir(s, codigo);
  assert.deepEqual(await new Promise((r) => s.emit('desuscribir', { codigo }, r)), { ok: true });
  const ev = esperar(s, 'evento.registrado', 500);
  await srv.peticion('POST', `/envios/${codigo}/eventos`, { token: ope, cuerpo: eventoBody() });
  assert.equal(await ev, null);
});

test('AC-63 / NFT-04 reconexión: tras cortar el socket y registrar 3 eventos, re-suscribir + historial?desde recupera 3/3 sin duplicados', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio();
  const vistos = new Map(); // id → veces
  const registrar = (p) => vistos.set(p.evento.id, (vistos.get(p.evento.id) ?? 0) + 1);
  let s = await srv.conectar(cliA);
  s.on('evento.registrado', registrar);
  await suscribir(s, codigo);
  const primero = esperar(s, 'evento.registrado');
  await srv.peticion('POST', `/envios/${codigo}/eventos`, { token: ope, cuerpo: eventoBody('RECOLECTADO') });
  const ultimo = (await primero).evento; // el cliente vio hasta aquí
  s.disconnect(); // corte de red
  // Durante el corte se registran 3 eventos válidos (el reloj de la API avanza entre ellos).
  const durante = [];
  for (const [estado, punto, min] of [['EN_TRANSITO', BALBOA, 10], ['EN_ADUANA', ADUANA, 60], ['EN_DISTRIBUCION', ENTREGA, 30]]) {
    desfase += min * 60_000;
    const r = await srv.peticion('POST', `/envios/${codigo}/eventos`, { token: ope, cuerpo: { estado, punto_control_id: punto.id, ubicacion: { lat: punto.lat, lng: punto.lng, precision_m: 8 } } });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    durante.push(r.body.evento.id);
  }
  // Reconexión: nuevo socket, re-suscripción automática y recuperación del historial.
  s = await srv.conectar(cliA);
  s.on('evento.registrado', registrar);
  await suscribir(s, codigo);
  const faltantes = await srv.peticion('GET', `/envios/${codigo}/historial?desde=${encodeURIComponent(ultimo.recibido_en)}`, { token: cliA });
  for (const e of faltantes.body) vistos.set(e.id, (vistos.get(e.id) ?? 0) + 1);
  assert.deepEqual(faltantes.body.map((e) => e.id).sort(), [...durante].sort(), '3/3 eventos recuperados');
  // Un evento nuevo llega por el socket sin repetir los anteriores.
  const nuevo = esperar(s, 'evento.registrado');
  desfase += 20 * 60_000;
  const ultimoEv = await srv.peticion('POST', `/envios/${codigo}/eventos`, { token: sup, cuerpo: { estado: 'ENTREGADO', punto_control_id: ENTREGA.id, ubicacion: { lat: ENTREGA.lat, lng: ENTREGA.lng, precision_m: 8 } } });
  assert.equal(ultimoEv.status, 201, JSON.stringify(ultimoEv.body));
  await nuevo;
  assert.ok([...vistos.values()].every((v) => v === 1), `0 duplicados: ${JSON.stringify([...vistos.values()])}`);
});

test('AC-19 / NFT-01 (RNF-01): evento → emisión Socket.IO < 60 s en 20 repeticiones (se reporta el máximo)', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const REPS = 20;
  const cliente = await srv.conectar(cliA);
  const medidas = [];
  for (let i = 0; i < REPS; i++) {
    const codigo = await nuevoEnvio();
    await suscribir(cliente, codigo);
    const llegada = new Promise((res) => cliente.once('evento.registrado', (p) => res({ p, t: Date.now() })));
    const t0 = Date.now();
    const r = await srv.peticion('POST', `/envios/${codigo}/eventos`, { token: ope, cuerpo: eventoBody() });
    const t201 = Date.now();
    assert.equal(r.status, 201);
    const { p, t: tRecepcion } = await llegada;
    medidas.push({
      emitido_menos_recibido_ms: Date.parse(p.emitido_en) - Date.parse(p.evento.recibido_en), // servidor: BD → emisión
      recepcion_menos_201_ms: tRecepcion - t201, // cliente: respuesta 201 → recepción del socket (puede ser negativo)
      peticion_a_recepcion_ms: tRecepcion - t0, // extremo a extremo
    });
    await new Promise((r) => cliente.emit('desuscribir', { codigo }, r));
  }
  const max = (k) => Math.max(...medidas.map((m) => m[k]));
  const informe = {
    prueba: 'NFT-01', requisito: 'RNF-01', criterio: '< 60000 ms (objetivo interno < 2000 ms)', repeticiones: REPS,
    maximo_ms: { emitido_menos_recibido: max('emitido_menos_recibido_ms'), recepcion_menos_201: max('recepcion_menos_201_ms'), peticion_a_recepcion: max('peticion_a_recepcion_ms') },
    medidas,
  };
  if (process.env.NFT_SALIDA) { mkdirSync(dirname(process.env.NFT_SALIDA), { recursive: true }); writeFileSync(process.env.NFT_SALIDA, JSON.stringify(informe, null, 2)); }
  t.diagnostic(`máximos (ms): ${JSON.stringify(informe.maximo_ms)}`);
  assert.equal(medidas.length, REPS);
  assert.ok(informe.maximo_ms.emitido_menos_recibido < 60_000);
  assert.ok(informe.maximo_ms.recepcion_menos_201 < 60_000);
  assert.ok(informe.maximo_ms.peticion_a_recepcion < 2_000, 'objetivo interno: < 2 s');
});

test('Calidad: alerta.creada al cliente no expone la regla ni el mensaje técnico; supervisión la recibe completa', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio();
  const c = await srv.conectar(cliA);
  await suscribir(c, codigo);
  const s = await srv.conectar(sup);
  await suscribir(s, codigo); // el supervisor también está en la sala del envío: no debe recibir la versión de cliente
  const paraCliente = esperar(c, 'alerta.creada');
  const recibidasSup = [];
  s.on('alerta.creada', (p) => recibidasSup.push(p));
  await srv.peticion('POST', `/envios/${codigo}/eventos`, { token: ope, cuerpo: eventoBody('ENTREGADO') }); // BR-01
  const a = (await paraCliente).alerta;
  assert.deepEqual(Object.keys(a).sort(), ['creada_en', 'envio_codigo', 'estado', 'id', 'mensaje', 'severidad', 'tipo']);
  assert.match(a.mensaje, /inconsistencia/);
  assert.ok(!JSON.stringify(a).includes('BR-01') && !JSON.stringify(a).includes('Secuencia'));
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(recibidasSup.length, 1, 'el supervisor recibe una sola copia');
  assert.equal(recibidasSup[0].alerta.regla, 'BR-01');
  assert.match(recibidasSup[0].alerta.mensaje, /Secuencia/);
});

test('Calidad: el token se revalida al unirse a una sala y la sesión termina al vencer', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const codigo = await nuevoEnvio();
  const corto = jwt.sign({ rol: 'cliente' }, 't', { subject: CLIENTE_A, expiresIn: 1 });
  const s = await srv.conectar(corto);
  const vencida = new Promise((res) => s.once('sesion.expirada', res));
  const cerrada = new Promise((res) => s.once('disconnect', res));
  await vencida;
  await cerrada;
  assert.equal(s.connected, false);
  await assert.rejects(srv.conectar(corto), /NO_AUTENTICADO/); // al reconectar con el token vencido
  // Usuario desactivado tras conectar: no puede unirse a la sala.
  const ok = await srv.conectar(cliB);
  await bd.pool.query("UPDATE usuarios SET activo = false WHERE email = 'b@tracecore.test'");
  const r = await suscribir(ok, codigo);
  assert.equal(r.ok, false);
  assert.equal(r.error.codigo, 'NO_AUTENTICADO');
  await bd.pool.query("UPDATE usuarios SET activo = true WHERE email = 'b@tracecore.test'");
});

test('Calidad: CORS de Socket.IO y de la API limitado a los orígenes configurados', async (t) => {
  assert.deepEqual(parsearOrigenes('http://a.test, http://b.test'), ['http://a.test', 'http://b.test']);
  assert.equal(parsearOrigenes('*'), '*');
  assert.deepEqual(parsearOrigenes(undefined), ['http://localhost:5173', 'http://127.0.0.1:5173']);
  if (!bd) return t.skip('sin PostgreSQL');
  const permitido = await fetch(`http://127.0.0.1:${srv.puerto}/socket.io/?EIO=4&transport=polling`, { headers: { origin: 'http://localhost:5173' } });
  const ajeno = await fetch(`http://127.0.0.1:${srv.puerto}/socket.io/?EIO=4&transport=polling`, { headers: { origin: 'http://malo.test' } });
  assert.equal(permitido.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  assert.equal(ajeno.headers.get('access-control-allow-origin'), null);
  const api = await fetch(`http://127.0.0.1:${srv.puerto}/api/v1/health`, { headers: { origin: 'http://malo.test' } });
  assert.equal(api.headers.get('access-control-allow-origin'), null);
});
