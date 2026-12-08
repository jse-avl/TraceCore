/**
 * NFT-03 / AC-62 (RNF-07): carga ligera con autocannon sobre una BD PostGIS aislada.
 * 20 conexiones × 30 s con un mix de GET /envios, GET /historial y POST /eventos.
 * Criterios: p95 < 500 ms (se reporta p97,5 como cota superior), 0 × 5xx y 0 eventos duplicados o perdidos.
 *
 * Uso: TEST_DATABASE_URL=postgres://… npm run carga -w apps/api   (CARGA_SEGUNDOS=30 por defecto)
 */
import autocannon from 'autocannon';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { crearBaseDePrueba, USUARIOS } from '../testing/db.js';

const SEGUNDOS = Number(process.env.CARGA_SEGUNDOS ?? 30);
const CONEXIONES = 20;
const N_ENVIOS = 4000;
const BALBOA = { id: '10000000-0000-0000-0000-000000000001', lat: 8.9586, lng: -79.5662 };

const bd = await crearBaseDePrueba();
if (!bd) { console.error('Define TEST_DATABASE_URL con un PostgreSQL/PostGIS accesible'); process.exit(2); }
// El servidor corre en un proceso aparte para que el cliente de carga no compita por su event loop.
const puerto = await new Promise((res) => { const s = createServer().listen(0, () => { const { port } = s.address(); s.close(() => res(port)); }); });
const url = new URL(bd.pool.options.connectionString);
const hijo = spawn(process.execPath, [fileURLToPath(new URL('../src/server.js', import.meta.url))], {
  env: { ...process.env, PORT: String(puerto), DATABASE_URL: url.toString(), JWT_SECRET: 'carga', LOGIN_MAX_INTENTOS: '1000' }, stdio: 'inherit',
});
const base = `http://127.0.0.1:${puerto}`;
for (let i = 0; i < 50; i++) { try { if ((await fetch(`${base}/health`)).ok) break; } catch { /* aún arrancando */ } await new Promise((res) => setTimeout(res, 200)); }
const login = async (rol) => (await (await fetch(`${base}/api/v1/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(USUARIOS[rol]) })).json()).token;
const operador = await login('operador');
const supervisor = await login('supervisor');

await bd.pool.query(
  `INSERT INTO envios (codigo, cliente_id, ruta_id)
   SELECT 'LD-' || g, '00000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000002' FROM generate_series(1, $1) g`, [N_ENVIOS]);

const creados = new Set(); // envíos con al menos un 201 (eventos aceptados según la API)
let contador = 0;
const siguiente = () => `LD-${(contador++ % N_ENVIOS) + 1}`;
const headers = (t) => ({ authorization: `Bearer ${t}`, 'content-type': 'application/json' });

const requests = [
  { method: 'GET', path: '/api/v1/envios', headers: headers(supervisor) },
  { method: 'GET', headers: headers(supervisor), setupRequest: (req) => ({ ...req, path: '/api/v1/envios/TC-0001/historial' }) },
  {
    method: 'POST', headers: headers(operador),
    setupRequest: (req, context) => {
      context.codigo = siguiente();
      return { ...req, path: `/api/v1/envios/${context.codigo}/eventos`, body: JSON.stringify({ estado: 'RECOLECTADO', punto_control_id: BALBOA.id, ubicacion: { lat: BALBOA.lat, lng: BALBOA.lng, precision_m: 8 } }) };
    },
    onResponse: (status, _body, context) => { if (status === 201) creados.add(context.codigo); },
  },
];

const solo = { get: [requests[0]], historial: [requests[1]], post: [requests[2]] }[process.env.CARGA_SOLO];
const r = await autocannon({ url: base, connections: CONEXIONES, duration: SEGUNDOS, requests: solo ?? requests });

await new Promise((res) => setTimeout(res, 3000)); // deja terminar las solicitudes en vuelo
const { rows: [{ total, maximo }] } = await bd.pool.query(
  "SELECT count(*)::int total, COALESCE(max(c),0)::int maximo FROM (SELECT count(*) c FROM eventos e JOIN envios en ON en.id = e.envio_id WHERE en.codigo LIKE 'LD-%' GROUP BY e.envio_id) x");
const { rows: enBd } = await bd.pool.query("SELECT en.codigo FROM eventos e JOIN envios en ON en.id = e.envio_id WHERE en.codigo LIKE 'LD-%'");
const guardados = new Set(enBd.map((x) => x.codigo));
const perdidos = [...creados].filter((c) => !guardados.has(c)).length; // 201 sin evento en la BD
const informe = {
  fecha: new Date().toISOString(), conexiones: CONEXIONES, segundos: SEGUNDOS,
  solicitudes: r.requests.total, rps_promedio: r.requests.average,
  latencia_ms: { promedio: r.latency.average, p50: r.latency.p50, p90: r.latency.p90, p97_5: r.latency.p97_5, p99: r.latency.p99, max: r.latency.max },
  http_5xx: r['5xx'], errores_red: r.errors, timeouts: r.timeouts,
  eventos_201: creados.size, envios_con_evento_en_bd: total, eventos_perdidos: perdidos, max_eventos_por_envio: maximo,
};
informe.criterios = {
  p95_menor_500ms: r.latency.p97_5 < 500, sin_5xx: r['5xx'] === 0 && r.errors === 0,
  sin_duplicados: maximo <= 1, sin_perdidos: perdidos === 0,
};
informe.ok = Object.values(informe.criterios).every(Boolean);
console.log(JSON.stringify(informe, null, 2));
if (process.env.CARGA_SALIDA) { mkdirSync(dirname(process.env.CARGA_SALIDA), { recursive: true }); writeFileSync(process.env.CARGA_SALIDA, JSON.stringify(informe, null, 2)); }

hijo.kill();
await bd.cerrar();
process.exit(informe.ok ? 0 : 1);
