import { test } from 'node:test';
import assert from 'node:assert/strict';
import nodemailer from 'nodemailer';
import { componerCorreo, crearCanalCorreo } from '../src/alertas/correo.js';
import { crearNotificador } from '../src/alertas/notificador.js';
import { calcularRetroceso } from '../src/alertas/retroceso.js';

const alertaBase = () => ({
  id: 'a1', tipo: 'RETRASO', severidad: 'alta', regla: 'BR-08', mensaje: 'Demora <excesiva>',
  envio_codigo: 'TC-0001', cliente_email: 'cliente@demo.test', intentos_notificacion: 0,
  notificada_correo_en: null, notificada_push_en: null,
});

function dbFalsa(filas) {
  const llamadas = [];
  return {
    llamadas,
    async query(sql, params) {
      llamadas.push({ sql, params });
      if (!sql.includes('FROM alertas a')) return { rows: [] };
      // Emula el WHERE: columnas de canales activos, retroceso y LIMIT.
      const cols = [...sql.matchAll(/a\.(notificada_\w+) IS NULL/g)].map((m) => m[1]);
      const [, limite, excluidas] = params;
      return { rows: filas.filter((f) => cols.some((c) => !f[c]) && !excluidas.includes(f.id)).slice(0, limite) };
    },
  };
}
const silencio = { error() {} };

test('AC-34: el correo incluye tipo, regla y enlace al portal', () => {
  const m = componerCorreo(alertaBase(), { portalUrl: 'http://portal.test/', remitente: 'a@t.test' });
  assert.match(m.subject, /RETRASO/);
  assert.match(m.text, /BR-08/);
  assert.match(m.text, /http:\/\/portal\.test\/envios\/TC-0001/);
  assert.ok(m.html.includes('Demora &lt;excesiva&gt;'), 'escapa HTML');
});

test('AC-34: envía el correo al cliente y registra notificada_correo_en', async () => {
  const transporte = nodemailer.createTransport({ jsonTransport: true });
  const enviados = [];
  const orig = transporte.sendMail.bind(transporte);
  transporte.sendMail = async (m) => { enviados.push(m); return orig(m); };
  const db = dbFalsa([alertaBase()]);
  const n = crearNotificador({ db, log: silencio, canales: [crearCanalCorreo({ transporte, portalUrl: 'http://p', remitente: 'a@t' })] });
  assert.equal(await n.procesarPendientes(), 1);
  assert.equal(enviados[0].to, 'cliente@demo.test');
  assert.ok(db.llamadas.some((c) => c.sql.includes('notificada_correo_en = now()')));
});

test('AC-35: si SMTP falla la alerta se conserva, se cuenta el intento y se reintenta con retroceso', async () => {
  let t = 1_000;
  let caido = true;
  const canal = { nombre: 'correo', columna: 'notificada_correo_en', async enviar() { if (caido) throw new Error('ECONNREFUSED'); } };
  const db = dbFalsa([alertaBase()]);
  const n = crearNotificador({ db, log: silencio, canales: [canal], ahora: () => t });

  assert.equal(await n.procesarPendientes(), 0);
  assert.ok(db.llamadas.some((c) => c.sql.includes('intentos_notificacion = $2') && c.params[1] === 1));
  assert.ok(!db.llamadas.some((c) => c.sql.includes('DELETE')), 'no borra la alerta');

  // Dentro del retroceso no reintenta
  const antes = db.llamadas.length;
  await n.procesarPendientes();
  assert.equal(db.llamadas.length, antes + 1, 'solo la consulta de pendientes');

  // SMTP vuelve y vence el retroceso: se envía y se registra
  caido = false;
  t += 10_000;
  assert.equal(await n.procesarPendientes(), 1);
  assert.ok(db.llamadas.some((c) => c.sql.includes('notificada_correo_en = now()')));
});

test('un canal caído no impide ni repite al otro canal', async () => {
  const llamadas = { correo: 0, push: 0 };
  const correo = { nombre: 'correo', columna: 'notificada_correo_en', async enviar() { llamadas.correo++; } };
  const push = { nombre: 'push', columna: 'notificada_push_en', async enviar() { llamadas.push++; throw new Error('FCM caído'); } };
  const db = dbFalsa([alertaBase()]);
  const n = crearNotificador({ db, log: silencio, canales: [correo, push] });
  await n.procesarPendientes();
  assert.deepEqual(llamadas, { correo: 1, push: 1 });
});

test('no envía por un canal ya notificado', async () => {
  let enviado = 0;
  const canal = { nombre: 'correo', columna: 'notificada_correo_en', async enviar() { enviado++; } };
  const a = { ...alertaBase(), notificada_correo_en: new Date() };
  const n = crearNotificador({ db: dbFalsa([a]), log: silencio, canales: [canal] });
  await n.procesarPendientes();
  assert.equal(enviado, 0);
});

test('rechaza columnas de canal no permitidas (evita inyección SQL)', () => {
  assert.throws(() => crearNotificador({ db: {}, canales: [{ nombre: 'x', columna: 'id; DROP' }] }));
});

test('retroceso exponencial con tope', () => {
  assert.equal(calcularRetroceso(0), 0);
  assert.equal(calcularRetroceso(1), 5_000);
  assert.equal(calcularRetroceso(3), 20_000);
  assert.equal(calcularRetroceso(20), 300_000);
});

// AC-34 de extremo a extremo: requiere Mailpit (docker compose up) y PostGIS.
test('AC-34: Mailpit recibe el correo', { skip: !process.env.MAILPIT_API }, async () => {
  const { crearTransporte } = await import('../src/alertas/correo.js');
  const canal = crearCanalCorreo({ transporte: crearTransporte(), portalUrl: 'http://p', remitente: 'a@t.test' });
  const marca = `TC-${Date.now()}`;
  await canal.enviar({ ...alertaBase(), envio_codigo: marca });
  const res = await (await fetch(`${process.env.MAILPIT_API}/api/v1/search?query=${marca}`)).json();
  assert.ok(res.messages_count >= 1);
});

test('RNF-02: con solo el canal de correo, más de 50 alertas ya notificadas no bloquean las nuevas', async () => {
  const filas = Array.from({ length: 60 }, (_, i) => ({
    ...alertaBase(), id: `v${i}`, notificada_correo_en: new Date(), notificada_push_en: null,
  }));
  filas.push({ ...alertaBase(), id: 'nueva' });
  const enviadas = [];
  const canal = { nombre: 'correo', columna: 'notificada_correo_en', async enviar(a) { enviadas.push(a.id); } };
  const n = crearNotificador({ db: dbFalsa(filas), log: silencio, canales: [canal] });
  assert.equal(await n.procesarPendientes({ limite: 50 }), 1);
  assert.deepEqual(enviadas, ['nueva']);
});

test('RNF-02: las alertas en retroceso no ocupan el límite', async () => {
  let t = 0;
  const filas = Array.from({ length: 5 }, (_, i) => ({ ...alertaBase(), id: `f${i}` }));
  let caido = true;
  const enviadas = [];
  const canal = { nombre: 'correo', columna: 'notificada_correo_en', async enviar(a) { if (caido) throw new Error('x'); enviadas.push(a.id); } };
  const n = crearNotificador({ db: dbFalsa(filas), log: silencio, canales: [canal], ahora: () => t });
  await n.procesarPendientes({ limite: 5 }); // las 5 fallan y entran en retroceso
  filas.push({ ...alertaBase(), id: 'nueva' });
  caido = false;
  await n.procesarPendientes({ limite: 5 }); // dentro del retroceso: solo la nueva
  assert.deepEqual(enviadas, ['nueva']);
});
