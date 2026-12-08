import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { evaluarEvento } from '../src/reglas/motor.js';
import { crearBaseDePrueba } from '../testing/db.js';

// Reglas evaluadas con distancias reales de PostGIS sobre el seed (PostGIS: ST_DistanceSphere / geography).
const PUNTO = { cristobal: '10000000-0000-0000-0000-000000000004', fz: '10000000-0000-0000-0000-000000000005', pacifico: '10000000-0000-0000-0000-000000000002',
  aduana: '10000000-0000-0000-0000-000000000003', david: '10000000-0000-0000-0000-000000000006', santiago: '10000000-0000-0000-0000-000000000007', penonomé: '10000000-0000-0000-0000-000000000009' };
const COORD = { cristobal: [-79.9087, 9.3547], fz: [-79.8960, 9.3550], pacifico: [-79.6150, 8.9740], david: [-82.4308, 8.4273], santiago: [-80.9833, 8.1000], penonomé: [-80.3667, 8.5167] };
const T1 = '30000000-0000-0000-0000-000000000001'; // EN_TRANSITO en la ruta 1
const OPERADOR = '00000000-0000-0000-0000-000000000002';
let bd;

before(async () => { bd = await crearBaseDePrueba(); });
after(async () => { await bd?.cerrar(); });

const ev = (estado, punto, { dlat = 0, dlng = 0, precision_m = 10, registrado_en = new Date() } = {}) => ({
  estado, punto_control_id: PUNTO[punto], registrado_en, ubicacion: { lat: COORD[punto][1] + dlat, lng: COORD[punto][0] + dlng, precision_m },
});
const evaluar = (envioId, evento, extra = {}) => evaluarEvento(bd.pool, { envioId, evento, ...extra });

async function nuevoEnvio({ ruta, estado, eventos = [], eta = null }) {
  const { rows: [e] } = await bd.pool.query(
    "INSERT INTO envios (codigo, cliente_id, ruta_id, estado, eta) VALUES ('X-' || substr(gen_random_uuid()::text,1,8), '00000000-0000-0000-0000-000000000003', $1, $2, $3) RETURNING id",
    [ruta, estado, eta]);
  for (const { estado: st, punto, hace_min } of eventos) {
    const [lng, lat] = COORD[punto];
    await bd.pool.query(
      `INSERT INTO eventos (envio_id, punto_control_id, operador_id, estado, ubicacion, registrado_en, recibido_en)
       VALUES ($1,$2,$3,$4,ST_SetSRID(ST_MakePoint($5,$6),4326), now() - make_interval(mins => $7), now() - make_interval(mins => $7))`,
      [e.id, PUNTO[punto], OPERADOR, st, lng, lat, hace_min]);
  }
  return e.id;
}
const RUTA1 = '20000000-0000-0000-0000-000000000001';
const RUTA3 = '20000000-0000-0000-0000-000000000003';

test('evento válido sobre el seed (TC-0001): se acepta y BR-06 avisa del retraso real (240 min > 120 × 1,5)', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const r = await evaluar(T1, ev('EN_TRANSITO', 'pacifico'));
  assert.equal(r.resultado, 'aceptado');
  assert.deepEqual(r.avisos.map((a) => a.regla), ['BR-06']);
  assert.ok(Math.abs(r.ctx.geo.punto_previo_a_punto_m - 52_406) < 50, 'ST_DistanceSphere FZ → Pacífico ≈ 52,4 km');
  assert.ok(r.ctx.geo.gps_a_punto_m < 1);
  assert.ok(r.ctx.geo.gps_a_trayecto_m < 1);
});

test('AC-12 BR-08 con PostGIS: GPS a 1,2 km del punto → rechazo; a 100 m → pasa', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const lejos = await evaluar(T1, ev('EN_TRANSITO', 'pacifico', { dlat: 0.0108 }));
  assert.equal(lejos.resultado, 'rechazado');
  assert.equal(lejos.rechazo.regla, 'BR-08');
  assert.ok(Math.abs(lejos.ctx.geo.gps_a_punto_m - 1200) < 20);
  const cerca = await evaluar(T1, ev('EN_TRANSITO', 'pacifico', { dlat: 0.0009 }));
  assert.equal(cerca.resultado, 'aceptado');
});

test('AC-13 BR-09 con PostGIS: 52 km en 10 min (312 km/h) se rechaza', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const id = await nuevoEnvio({ ruta: RUTA1, estado: 'EN_TRANSITO', eventos: [{ estado: 'RECOLECTADO', punto: 'cristobal', hace_min: 20 }, { estado: 'EN_TRANSITO', punto: 'fz', hace_min: 10 }] });
  const r = await evaluar(id, ev('EN_TRANSITO', 'pacifico'));
  assert.equal(r.rechazo.regla, 'BR-09');
});

test('AC-13 BR-09 con PostGIS: 52 km en 40 min (78 km/h) se acepta', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const id = await nuevoEnvio({ ruta: RUTA1, estado: 'EN_TRANSITO', eventos: [{ estado: 'RECOLECTADO', punto: 'cristobal', hace_min: 60 }, { estado: 'EN_TRANSITO', punto: 'fz', hace_min: 40 }] });
  assert.equal((await evaluar(id, ev('EN_TRANSITO', 'pacifico'))).resultado, 'aceptado');
});

test('AC-14 BR-11 con datos reales: Aduana Tocumen no pertenece a la ruta 1', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const r = await evaluar(T1, { ...ev('EN_TRANSITO', 'pacifico'), punto_control_id: PUNTO.aduana, ubicacion: { lat: 9.0714, lng: -79.3835, precision_m: 5 } });
  assert.equal(r.rechazo.regla, 'BR-11');
  assert.equal(r.rechazo.tipo, 'DESVIO');
});

test('AC-60 BR-14 con PostGIS: Pacífico → David (≈ 360 km) se rechaza; Santiago → David (≈ 163 km) se acepta', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const lejos = await nuevoEnvio({ ruta: RUTA3, estado: 'EN_TRANSITO', eventos: [{ estado: 'RECOLECTADO', punto: 'pacifico', hace_min: 1200 }, { estado: 'EN_TRANSITO', punto: 'pacifico', hace_min: 1100 }] });
  const r1 = await evaluar(lejos, ev('EN_DISTRIBUCION', 'david'));
  assert.equal(r1.rechazo.regla, 'BR-14');
  assert.ok(r1.ctx.geo.punto_previo_a_punto_m > 165_000);

  const cerca = await nuevoEnvio({ ruta: RUTA3, estado: 'EN_TRANSITO', eventos: [{ estado: 'RECOLECTADO', punto: 'pacifico', hace_min: 1200 }, { estado: 'EN_TRANSITO', punto: 'santiago', hace_min: 600 }] });
  const r2 = await evaluar(cerca, ev('EN_DISTRIBUCION', 'david'));
  assert.equal(r2.resultado, 'aceptado', JSON.stringify(r2.rechazo));
  const km = r2.ctx.geo.punto_previo_a_punto_m / 1000;
  assert.ok(km > 150 && km <= 165, `${km} km está en la zona de tolerancia (150–165 km)`);
});

test('AC-16 BR-12 con PostGIS: a > 5 km de la línea se acepta con aviso DESVIO; sobre la línea no avisa', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const { rows: [ruta] } = await bd.pool.query(
    `INSERT INTO rutas (nombre, internacional, trayecto) VALUES ('Línea desplazada', false,
       ST_GeomFromText('LINESTRING(-79.9087 9.4547,-79.8960 9.4550)', 4326)) RETURNING id`);
  await bd.pool.query('INSERT INTO ruta_puntos (ruta_id, orden, punto_control_id) VALUES ($1,1,$2),($1,2,$3)', [ruta.id, PUNTO.cristobal, PUNTO.fz]);
  const id = await nuevoEnvio({ ruta: ruta.id, estado: 'RECOLECTADO', eventos: [{ estado: 'RECOLECTADO', punto: 'cristobal', hace_min: 30 }] });
  const r = await evaluar(id, ev('EN_TRANSITO', 'fz'));
  assert.equal(r.resultado, 'aceptado');
  assert.deepEqual(r.avisos.map((a) => [a.regla, a.tipo]), [['BR-12', 'DESVIO']]);
  assert.ok(r.ctx.geo.gps_a_trayecto_m > 5000 && r.ctx.geo.gps_a_trayecto_m < 12_000);

  const sobre = await evaluar(T1, ev('EN_TRANSITO', 'pacifico'));
  assert.ok(!sobre.avisos.some((a) => a.regla === 'BR-12'));
});

test('AC-15 BR-06 sin retraso: tramo dentro del estimado × 1,5', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const id = await nuevoEnvio({ ruta: RUTA1, estado: 'EN_TRANSITO', eta: new Date(Date.now() + 3 * 3600_000), eventos: [{ estado: 'RECOLECTADO', punto: 'cristobal', hace_min: 200 }, { estado: 'EN_TRANSITO', punto: 'fz', hace_min: 100 }] });
  const r = await evaluar(id, ev('EN_TRANSITO', 'pacifico'));
  assert.equal(r.resultado, 'aceptado');
  assert.deepEqual(r.avisos, []);
});

test('BR-13 con datos reales: el mismo evento recién guardado es duplicado', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const id = await nuevoEnvio({ ruta: RUTA1, estado: 'RECOLECTADO', eventos: [{ estado: 'RECOLECTADO', punto: 'cristobal', hace_min: 0 }] });
  const r = await evaluar(id, ev('RECOLECTADO', 'cristobal'));
  assert.equal(r.resultado, 'duplicado');
});

test('RNF-03: tiempo de evaluación razonable (< 250 ms por evento con BD local, con otras pruebas en paralelo)', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const t0 = performance.now();
  for (let i = 0; i < 20; i++) await evaluar(T1, ev('EN_TRANSITO', 'pacifico'));
  assert.ok((performance.now() - t0) / 20 < 250);
});
