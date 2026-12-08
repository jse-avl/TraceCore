import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearCanalPush, componerPush, registrarSuscripcion, crearHandlerSuscripcion, crearMensajeria } from '../src/alertas/push.js';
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

test('AC-36: registra el token en suscripciones_push de forma idempotente', async () => {
  const d = db();
  await registrarSuscripcion(d, { usuarioId: 'u1', token: 'tok-123456789' });
  assert.match(d.llamadas[0].sql, /ON CONFLICT \(fcm_token\)/);
  assert.deepEqual(d.llamadas[0].params, ['u1', 'tok-123456789', 'web']);
});

test('AC-36: el handler valida el token y responde 201', async () => {
  const d = db();
  const h = crearHandlerSuscripcion(d);
  const res = () => { const r = { status(c) { r.codigo = c; return r; }, json(b) { r.cuerpo = b; return r; } }; return r; };
  const mala = res();
  await h({ body: { token: 'x' }, usuario: { id: 'u1' } }, mala);
  assert.equal(mala.codigo, 400);
  const buena = res();
  await h({ body: { token: 'tok-123456789' }, usuario: { id: 'u1' } }, buena);
  assert.equal(buena.codigo, 201);
});

test('sin FCM_SERVICE_ACCOUNT_JSON el push queda desactivado', () => {
  assert.equal(crearMensajeria({}), null);
});

test('componerPush incluye datos para abrir el envío', () => {
  assert.equal(componerPush(alerta, { portalUrl: 'http://p/' }).data.regla, 'BR-09');
});
