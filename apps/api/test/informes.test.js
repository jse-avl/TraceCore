import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import ExcelJS from 'exceljs';
import { construirInforme, filtrosSchema } from '../src/informes/datos.js';
import { generarPdf } from '../src/informes/pdf.js';
import { generarExcel } from '../src/informes/excel.js';
import { crearRouterInformes, TIPO_XLSX } from '../src/informes/router.js';

const U1 = '11111111-1111-4111-8111-111111111111';
const filas = [
  { codigo: 'TC-0001', cliente: 'Cliente A', ruta: 'Colón – Panamá', estado: 'ENTREGADO', eta: new Date('2026-12-01T10:00:00Z'), creado_en: new Date('2026-11-30T10:00:00Z'), alertas: 1 },
  { codigo: 'TC-0002', cliente: 'Cliente B', ruta: 'Panamá – David', estado: 'EN_TRANSITO', eta: null, creado_en: new Date('2026-12-02T10:00:00Z'), alertas: 2 },
];
const dbFalsa = (rows = filas) => ({ llamadas: [], async query(sql, p) { this.llamadas.push(p); return { rows }; } });

test('AC-38: pasa los filtros como parámetros y calcula el resumen', async () => {
  const db = dbFalsa();
  const inf = await construirInforme(db, { desde: '2026-11-01', hasta: '2026-12-31', ruta: U1 });
  assert.deepEqual(db.llamadas[0], ['2026-11-01', '2026-12-31', U1, null]);
  assert.equal(inf.resumen.total_envios, 2);
  assert.equal(inf.resumen.entregados, 1);
  assert.equal(inf.resumen.total_alertas, 3);
  assert.deepEqual(inf.resumen.por_estado, { ENTREGADO: 1, EN_TRANSITO: 1 });
});

test('AC-38: valida filtros (fechas, uuid y rango)', () => {
  assert.equal(filtrosSchema.safeParse({ desde: 'ayer' }).success, false);
  assert.equal(filtrosSchema.safeParse({ ruta: 'x' }).success, false);
  assert.equal(filtrosSchema.safeParse({ desde: '2026-12-02', hasta: '2026-12-01' }).success, false);
  assert.equal(filtrosSchema.parse({}).formato, 'json');
});

test('AC-39: genera un PDF válido', async () => {
  const pdf = await generarPdf(await construirInforme(dbFalsa(), {}));
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.ok(pdf.length > 1000);
});

test('AC-39: PDF sin envíos no falla', async () => {
  const pdf = await generarPdf(await construirInforme(dbFalsa([]), {}));
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
});

test('AC-40: el Excel trae los mismos datos', async () => {
  const buf = await generarExcel(await construirInforme(dbFalsa(), {}));
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const hoja = wb.getWorksheet('Envíos');
  assert.equal(hoja.rowCount, 3);
  assert.equal(hoja.getRow(2).getCell(1).value, 'TC-0001');
  assert.equal(hoja.getRow(3).getCell(7).value, 2);
  assert.equal(wb.getWorksheet('Resumen').getRow(2).getCell(2).value, 2);
});

async function servir(opciones) {
  const app = express();
  app.use(crearRouterInformes({ db: dbFalsa(), autenticar: (_q, _s, n) => n(), exigirRol: () => (_q, _s, n) => n(), ...opciones }));
  const server = app.listen(0);
  return { base: `http://127.0.0.1:${server.address().port}`, cerrar: () => server.close() };
}

test('GET /informes entrega json, pdf y xlsx con el tipo correcto', async () => {
  const s = await servir({});
  const j = await fetch(`${s.base}/informes?cliente=${U1}`);
  assert.equal(j.status, 200);
  assert.equal((await j.json()).resumen.total_envios, 2);
  const p = await fetch(`${s.base}/informes?formato=pdf`);
  assert.equal(p.headers.get('content-type'), 'application/pdf');
  const x = await fetch(`${s.base}/informes?formato=xlsx`);
  assert.equal(x.headers.get('content-type'), TIPO_XLSX);
  assert.match(x.headers.get('content-disposition'), /informe\.xlsx/);
  const malo = await fetch(`${s.base}/informes?desde=mal`);
  assert.equal(malo.status, 400);
  s.cerrar();
});

test('GET /informes exige el rol supervisor', async () => {
  const exigirRol = (rol) => (_q, res) => res.status(403).json({ error: { codigo: 'PROHIBIDO', rol } });
  const s = await servir({ exigirRol });
  assert.equal((await fetch(`${s.base}/informes`)).status, 403);
  s.cerrar();
});

test('el router falla cerrado: exige autenticar y exigirRol', () => {
  assert.throws(() => crearRouterInformes({ db: dbFalsa() }), /requiere autenticar y exigirRol/);
  assert.throws(() => crearRouterInformes({ db: dbFalsa(), autenticar: () => {} }), /requiere/);
});

// Integración con PostgreSQL/PostGIS y auth real (AC-38 a AC-40 + AC-03).
import { before, after } from 'node:test';
import { createApp } from '../src/app.js';
import { cargarConfig } from '../src/config.js';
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

test('GET /api/v1/informes: sin token 401, cliente 403, supervisor 200 en json, pdf y xlsx', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  assert.equal((await srv.peticion('GET', '/informes')).status, 401);
  const cliente = await tokenDe(srv.peticion, 'cliente');
  assert.equal((await srv.peticion('GET', '/informes', { token: cliente })).status, 403);
  const sup = await tokenDe(srv.peticion, 'supervisor');
  const j = await srv.peticion('GET', '/informes?desde=2020-01-01&hasta=2100-01-01', { token: sup });
  assert.equal(j.status, 200);
  assert.ok(j.body.resumen.total_envios >= 1);
  const vacio = await srv.peticion('GET', '/informes?desde=2100-01-01', { token: sup });
  assert.equal(vacio.body.resumen.total_envios, 0);
  for (const f of ['pdf', 'xlsx']) {
    const r = await fetch(`${srv.base}/informes?formato=${f}`, { headers: { Authorization: `Bearer ${sup}` } });
    assert.equal(r.status, 200);
  }
});
