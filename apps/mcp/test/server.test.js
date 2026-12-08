import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { crearServidor } from '../src/server.js';
import { ocultar } from '../src/tools.js';
import { leerConfig, afirmarConfigSegura } from '../src/config.js';

const TOKEN = 'jwt.secreto.de.servicio';
const config = { apiUrl: 'http://api.test/api/v1', token: TOKEN };

function apiFalsa(rutas) {
  const llamadas = [];
  const fetchImpl = async (url, init) => {
    llamadas.push({ url: String(url), init });
    const u = new URL(url);
    const r = rutas[u.pathname.replace('/api/v1', '')];
    const { status = 200, cuerpo } = typeof r === 'function' ? r(u) : r ?? { status: 404, cuerpo: { error: { codigo: 'NO_ENCONTRADO', mensaje: 'no existe' } } };
    return new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } });
  };
  return { fetchImpl, llamadas };
}

async function conectar(rutas) {
  const api = apiFalsa(rutas);
  const server = crearServidor(config, api.fetchImpl);
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'prueba', version: '0' });
  await Promise.all([server.connect(a), client.connect(b)]);
  return { client, api };
}
const texto = (r) => r.content[0].text;

test('expone las tres herramientas con esquema', async () => {
  const { client } = await conectar({});
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), ['consultar_envio', 'generar_informe', 'listar_alertas']);
  assert.ok(tools.every((t) => t.inputSchema?.type === 'object'));
});

test('AC-41: consultar_envio devuelve estado, ETA e historial', async () => {
  const { client, api } = await conectar({
    '/envios/TC-0001': { cuerpo: { codigo: 'TC-0001', estado: 'EN_TRANSITO', eta: '2026-12-10T10:00:00Z' } },
    '/envios/TC-0001/historial': { cuerpo: [{ estado: 'RECOLECTADO' }, { estado: 'EN_TRANSITO' }] },
  });
  const r = await client.callTool({ name: 'consultar_envio', arguments: { codigo: 'TC-0001' } });
  const d = JSON.parse(texto(r));
  assert.equal(d.estado, 'EN_TRANSITO');
  assert.equal(d.eta, '2026-12-10T10:00:00Z');
  assert.equal(d.historial.length, 2);
  assert.equal(api.llamadas[0].init.headers.Authorization, `Bearer ${TOKEN}`);
});

test('AC-42: listar_alertas aplica los filtros', async () => {
  const { client, api } = await conectar({ '/alertas': { cuerpo: [{ id: 'a1', tipo: 'RETRASO' }] } });
  const r = await client.callTool({ name: 'listar_alertas', arguments: { estado: 'abierta', tipo: 'RETRASO' } });
  assert.equal(JSON.parse(texto(r)).total, 1);
  assert.equal(new URL(api.llamadas[0].url).searchParams.get('estado'), 'abierta');
  assert.equal(new URL(api.llamadas[0].url).searchParams.get('tipo'), 'RETRASO');
});

test('listar_alertas rechaza filtros inválidos', async () => {
  const { client } = await conectar({});
  const r = await client.callTool({ name: 'listar_alertas', arguments: { estado: 'otra' } }).catch((e) => ({ isError: true, e }));
  assert.equal(r.isError, true);
});

test('AC-43: generar_informe devuelve resumen y enlaces de descarga', async () => {
  const { client, api } = await conectar({
    '/informes': { cuerpo: { filtros: { desde: '2026-12-01' }, resumen: { total_envios: 3 } } },
  });
  const r = await client.callTool({ name: 'generar_informe', arguments: { desde: '2026-12-01', hasta: '2026-12-31' } });
  const d = JSON.parse(texto(r));
  assert.equal(d.resumen.total_envios, 3);
  assert.match(d.descargas.pdf, /\/informes\?desde=2026-12-01&hasta=2026-12-31&formato=pdf$/);
  assert.match(d.descargas.xlsx, /formato=xlsx$/);
  assert.equal(new URL(api.llamadas[0].url).searchParams.get('formato'), 'json');
});

test('AC-66: errores de la API no filtran el token', async () => {
  const { client } = await conectar({
    '/envios/TC-9': { status: 401, cuerpo: { error: { codigo: 'NO_AUTORIZADO', mensaje: `token ${TOKEN} inválido` } } },
    '/envios/TC-9/historial': { status: 401, cuerpo: { error: { codigo: 'NO_AUTORIZADO', mensaje: `token ${TOKEN} inválido` } } },
  });
  const r = await client.callTool({ name: 'consultar_envio', arguments: { codigo: 'TC-9' } });
  assert.equal(r.isError, true);
  assert.ok(!texto(r).includes(TOKEN));
  assert.match(texto(r), /401/);
});

test('AC-66: ocultar enmascara el token', () => {
  assert.equal(ocultar(`x ${TOKEN} y`, TOKEN), 'x *** y');
});

test('AC-66: exige TRACECORE_API_TOKEN y no usa base de datos', () => {
  assert.throws(() => afirmarConfigSegura(leerConfig({})), /TRACECORE_API_TOKEN/);
  const cfg = leerConfig({ TRACECORE_API_TOKEN: 't', DATABASE_URL: 'postgres://x' });
  assert.deepEqual(Object.keys(cfg).sort(), ['apiUrl', 'token']);
});

test('AC-66: el proceso arranca sin token y falla sin imprimir secretos', async () => {
  const p = spawn(process.execPath, [fileURLToPath(new URL('../src/server.js', import.meta.url))], {
    env: { ...process.env, TRACECORE_API_TOKEN: '' },
  });
  let err = '';
  p.stderr.on('data', (d) => (err += d));
  const code = await new Promise((res) => p.on('close', res));
  assert.equal(code, 1);
  assert.match(err, /TRACECORE_API_TOKEN/);
});
