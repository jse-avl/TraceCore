import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import nodemailer from 'nodemailer';
import { crearNotificador } from '../src/alertas/notificador.js';
import { crearCanalCorreo } from '../src/alertas/correo.js';

// Requiere PostGIS migrado y con seed (CI y docker compose): se omite sin DATABASE_URL.
const URL_BD = process.env.DATABASE_URL;
const pool = URL_BD ? new pg.Pool({ connectionString: URL_BD, max: 2 }) : null;
const marca = `prueba-correo-${Date.now()}`;
after(async () => {
  if (pool) {
    await pool.query('DELETE FROM alertas WHERE mensaje LIKE $1', [`${marca}%`]);
    await pool.end();
  }
});

const crearCanal = () => {
  const enviados = [];
  const transporte = nodemailer.createTransport({ jsonTransport: true });
  const sendMail = transporte.sendMail.bind(transporte);
  transporte.sendMail = async (m) => { enviados.push(m); return sendMail(m); };
  return { enviados, canal: crearCanalCorreo({ transporte, portalUrl: 'http://p', remitente: 'a@t.test' }) };
};
const silencio = { error() {} };

async function envioDemo() {
  const { rows } = await pool.query('SELECT id FROM envios ORDER BY codigo LIMIT 1');
  return rows[0].id;
}

test('AC-34: notificada_correo_en − creada_en < 5 min con el SQL real contra PostGIS', { skip: !pool && 'DATABASE_URL no definida' }, async () => {
  const envio = await envioDemo();
  const { rows } = await pool.query(
    `INSERT INTO alertas (envio_id, tipo, severidad, regla, mensaje) VALUES ($1,'RETRASO','alta','BR-08',$2) RETURNING id`,
    [envio, `${marca}-ac34`],
  );
  const { enviados, canal } = crearCanal();
  await crearNotificador({ db: pool, canales: [canal], log: silencio }).procesarPendientes({ limite: 500 });
  const r = await pool.query(
    `SELECT (notificada_correo_en - creada_en) < interval '5 minutes' AS a_tiempo, notificada_correo_en IS NOT NULL AS enviada
       FROM alertas WHERE id = $1`,
    [rows[0].id],
  );
  assert.deepEqual(r.rows[0], { a_tiempo: true, enviada: true });
  assert.ok(enviados.some((m) => m.text.includes('BR-08')));
});

test('RNF-02: con más de 50 alertas ya notificadas, la nueva se envía (SQL real)', { skip: !pool && 'DATABASE_URL no definida' }, async () => {
  const envio = await envioDemo();
  await pool.query(
    `INSERT INTO alertas (envio_id, tipo, severidad, regla, mensaje, notificada_correo_en, creada_en)
     SELECT $1,'RETRASO','baja','BR-08',$2 || '-vieja-' || g, now(), now() - interval '1 day' - g * interval '1 second'
       FROM generate_series(1, 60) g`,
    [envio, marca],
  );
  const { rows } = await pool.query(
    `INSERT INTO alertas (envio_id, tipo, severidad, regla, mensaje) VALUES ($1,'DESVIO','media','BR-09',$2) RETURNING id`,
    [envio, `${marca}-nueva`],
  );
  const { canal } = crearCanal();
  await crearNotificador({ db: pool, canales: [canal], log: silencio }).procesarPendientes({ limite: 50 });
  const r = await pool.query('SELECT notificada_correo_en IS NOT NULL AS enviada FROM alertas WHERE id = $1', [rows[0].id]);
  assert.equal(r.rows[0].enviada, true);
});

test('SQL real: una alerta con SMTP caído suma intentos y no se pierde', { skip: !pool && 'DATABASE_URL no definida' }, async () => {
  const envio = await envioDemo();
  const { rows } = await pool.query(
    `INSERT INTO alertas (envio_id, tipo, severidad, regla, mensaje) VALUES ($1,'RETRASO','alta','BR-08',$2) RETURNING id`,
    [envio, `${marca}-caido`],
  );
  const caido = { nombre: 'correo', columna: 'notificada_correo_en', async enviar() { throw new Error('SMTP caído'); } };
  await crearNotificador({ db: pool, canales: [caido], log: silencio }).procesarPendientes({ limite: 500 });
  const r = await pool.query('SELECT intentos_notificacion, notificada_correo_en FROM alertas WHERE id = $1', [rows[0].id]);
  assert.equal(r.rows[0].intentos_notificacion, 1);
  assert.equal(r.rows[0].notificada_correo_en, null);
});
