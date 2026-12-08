import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearCanalPush, componerPush, crearMensajeria } from '../src/alertas/push.js';
import { crearNotificador } from '../src/alertas/notificador.js';

const alerta = { id: 'a1', tipo: 'DESVIO', regla: 'BR-09', mensaje: 'Fuera de ruta', envio_codigo: 'TC-0002', cliente_id: 'c1', intentos_notificacion: 0 };
const log = { warn() {}, error() {} };

function db({ tokens = [] } = {}) {
  const llamadas = [];
  return {
    llamadas,
    async query(sql, params) {
      llamadas.push({ sql, params });
      if (sql.includes('FROM suscripciones_push')) return { rows: tokens.map((fcm_token) => ({ fcm_token })) };
      return { rows: [] };
    },
  };
}
const ok = { success: true };
const falla = (code) => ({ success: false, error: { code } });

test('AC-37: envía push a los tokens del cliente y supervisores', async () => {
  const d = db({ tokens: ['t1', 't2'] });
  let enviado;
  const mensajeria = { async sendEachForMulticast(m) { enviado = m; return { successCount: 2, responses: [ok, ok] }; } };
  await crearCanalPush({ db: d, mensajeria, portalUrl: 'http://p', log }).enviar(alerta);
  assert.deepEqual(enviado.tokens, ['t1', 't2']);
  assert.match(enviado.notification.title, /DESVIO/);
  assert.equal(enviado.data.url, 'http://p/envios/TC-0002');
  assert.deepEqual(d.llamadas[0].params, ['c1']);
});

test('AC-37: elimina los tokens inválidos', async () => {
  const d = db({ tokens: ['bueno', 'muerto'] });
  const mensajeria = { async sendEachForMulticast() { return { successCount: 1, responses: [ok, falla('messaging/registration-token-not-registered')] }; } };
  await crearCanalPush({ db: d, mensajeria, portalUrl: 'http://p', log }).enviar(alerta);
  const del = d.llamadas.find((c) => c.sql.includes('DELETE'));
  assert.deepEqual(del.params, [['muerto']]);
});

test('sin suscriptores no llama a FCM', async () => {
  let llamado = false;
  const mensajeria = { async sendEachForMulticast() { llamado = true; } };
  await crearCanalPush({ db: db(), mensajeria, portalUrl: 'http://p', log }).enviar(alerta);
  assert.equal(llamado, false);
});

test('AC-64: FCM caído lanza para que el notificador reintente; el correo no se ve afectado', async () => {
  let t = 0;
  let caido = true;
  const d = db({ tokens: ['t1'] });
  const mensajeria = {
    async sendEachForMulticast() {
      if (caido) throw new Error('FCM 503');
      return { successCount: 1, responses: [ok] };
    },
  };
  let correos = 0;
  const correo = { nombre: 'correo', columna: 'notificada_correo_en', async enviar() { correos++; } };
  const filas = [{ ...alerta, notificada_correo_en: null, notificada_push_en: null }];
  const sqlDb = {
    llamadas: d.llamadas,
    async query(sql, params) {
      if (sql.includes('FROM alertas a')) return { rows: filas };
      if (sql.includes('notificada_correo_en = now()')) filas[0].notificada_correo_en = true;
      return d.query(sql, params);
    },
  };
  const n = crearNotificador({ db: sqlDb, log, ahora: () => t, canales: [correo, crearCanalPush({ db: sqlDb, mensajeria, portalUrl: 'http://p', log })] });
  await n.procesarPendientes();
  assert.equal(correos, 1);
  assert.ok(d.llamadas.some((c) => c.sql.includes('intentos_notificacion = $2')));
  assert.ok(!d.llamadas.some((c) => c.sql.includes('notificada_push_en = now()')));

  caido = false;
  t += 10_000;
  await n.procesarPendientes();
  assert.equal(correos, 1, 'el correo no se reenvía');
  assert.ok(d.llamadas.some((c) => c.sql.includes('notificada_push_en = now()')));
});

test('sin FCM_SERVICE_ACCOUNT_JSON el push queda desactivado', () => {
  assert.equal(crearMensajeria({}), null);
});

test('componerPush incluye datos para abrir el envío', () => {
  assert.equal(componerPush(alerta, { portalUrl: 'http://p/' }).data.regla, 'BR-09');
});

// AC-36 + AC-37 con PostgreSQL real: el endpoint de auth (#21) guarda fcm_token y el canal push lo encuentra.
import { before, after } from 'node:test';
import { createApp } from '../src/app.js';
import { cargarConfig } from '../src/config.js';
import { tokensDestino } from '../src/alertas/push.js';
import { crearBaseDePrueba, arrancar, tokenDe } from '../testing/db.js';

const cfg = cargarConfig({ JWT_SECRET: 'secreto-de-prueba' });
let bd, srv;
before(async () => {
  bd = await crearBaseDePrueba();
  if (bd) srv = await arrancar(createApp({ db: bd.pool, config: cfg }));
});
after(async () => {
  await srv?.cerrar();
  await bd?.cerrar();
});

test('AC-36/AC-37: POST /auth/push-suscripciones guarda fcm_token y llega a cliente y supervisores', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  for (const [rol, fcm_token] of [['cliente', 'tok-cliente-0001'], ['supervisor', 'tok-supervisor-0001'], ['operador', 'tok-operador-0001']]) {
    const token = await tokenDe(srv.peticion, rol);
    assert.equal((await srv.peticion('POST', '/auth/push-suscripciones', { token, cuerpo: { fcm_token } })).status, 201);
  }
  const { rows } = await bd.pool.query("SELECT id FROM usuarios WHERE rol = 'cliente' LIMIT 1");
  const tokens = await tokensDestino(bd.pool, rows[0].id);
  assert.deepEqual(tokens.sort(), ['tok-cliente-0001', 'tok-supervisor-0001']); // sin el operador
});
