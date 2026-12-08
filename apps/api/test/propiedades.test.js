import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { ESTADOS } from '@tracecore/shared';
import { registrarEvento } from '../src/eventos/service.js';
import { crearBaseDePrueba } from '../testing/db.js';

/**
 * AC-61 / NFT-09 (RNF-03): 200 eventos aleatorios por el servicio real; todo lo que quedó en
 * `eventos` debe cumplir BR-01..BR-05, BR-08..BR-11 y BR-14. La verificación es independiente del
 * motor: recalcula con SQL/PostGIS y reglas escritas aparte.
 */
const MIN = 60_000;
const OPERADOR = { id: '00000000-0000-0000-0000-000000000002', rol: 'operador' };
const CLIENTE = '00000000-0000-0000-0000-000000000003';
const RUTAS = ['20000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000003'];
let bd;

before(async () => { bd = await crearBaseDePrueba(); });
after(async () => { await bd?.cerrar(); });

function prng(semilla) { // mulberry32: reproducible
  let a = semilla;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

test('AC-61 / NFT-09: 200 eventos aleatorios → 0 violaciones en lo persistido', async (t) => {
  if (!bd) return t.skip('sin PostgreSQL');
  const rnd = prng(20261208);
  const elegir = (xs) => xs[Math.floor(rnd() * xs.length)];
  const entre = (a, b) => a + rnd() * (b - a);

  const { rows: puntos } = await bd.pool.query('SELECT id, ST_Y(ubicacion) lat, ST_X(ubicacion) lng FROM puntos_control');
  const { rows: rp } = await bd.pool.query('SELECT ruta_id, orden, punto_control_id FROM ruta_puntos ORDER BY ruta_id, orden');
  const puntosDe = (ruta) => rp.filter((x) => x.ruta_id === ruta);
  const envios = [];
  for (let i = 0; i < 12; i++) {
    const ruta = RUTAS[i % 3];
    const { rows: [e] } = await bd.pool.query("INSERT INTO envios (codigo, cliente_id, ruta_id) VALUES ($1,$2,$3) RETURNING id, codigo, ruta_id", [`PR-${i}`, CLIENTE, ruta]);
    envios.push({ ...e, estado: 'CREADO', orden: 0 });
  }

  let ahora = new Date();
  const conteo = { creado: 0, rechazado: 0, duplicado: 0 };
  for (let i = 0; i < 200; i++) {
    ahora = new Date(ahora.getTime() + entre(1, 120) * MIN);
    const e = elegir(envios);
    let cuerpo;
    if (rnd() < 0.65) { // intento plausible: siguiente estado en un punto de la ruta, GPS cercano
      const idx = ESTADOS.indexOf(e.estado);
      const estado = ESTADOS[Math.min(idx + (rnd() < 0.15 ? 2 : 1), ESTADOS.length - 1)];
      const candidatos = puntosDe(e.ruta_id).filter((x) => x.orden >= e.orden);
      const rpt = elegir(candidatos.length ? candidatos : puntosDe(e.ruta_id));
      const p = puntos.find((x) => x.id === rpt.punto_control_id);
      cuerpo = { estado, punto_control_id: p.id, ubicacion: { lat: p.lat + entre(-0.002, 0.002), lng: p.lng + entre(-0.002, 0.002), precision_m: entre(3, 130) } };
    } else { // intento caótico
      const p = elegir(puntos);
      cuerpo = {
        estado: elegir(ESTADOS), punto_control_id: p.id,
        ubicacion: { lat: p.lat + entre(-0.03, 0.03), lng: p.lng + entre(-0.03, 0.03), precision_m: entre(3, 200) },
        registrado_en: new Date(ahora.getTime() + entre(-30 * 60, 10) * MIN).toISOString(),
      };
    }
    const r = await registrarEvento(bd.pool, { codigo: e.codigo, usuario: OPERADOR, cuerpo, ahora });
    conteo[r.estado]++;
    if (r.estado === 'creado') {
      e.estado = r.evento.estado;
      e.orden = puntosDe(e.ruta_id).find((x) => x.punto_control_id === r.evento.punto_control_id)?.orden ?? e.orden;
    }
  }
  assert.ok(conteo.creado >= 40, `aceptados: ${conteo.creado}`);
  assert.ok(conteo.rechazado >= 40, `rechazados: ${conteo.rechazado}`);

  const { rows } = await bd.pool.query(
    `SELECT e.envio_id, en.codigo, e.estado, e.punto_control_id, e.precision_m, e.registrado_en, e.recibido_en, r.internacional,
            pc.activo, pc.radio_m, rp.orden,
            ST_DistanceSphere(e.ubicacion, pc.ubicacion) AS d_punto,
            ST_DistanceSphere(lag(e.ubicacion) OVER w, e.ubicacion) AS d_prev,
            ST_DistanceSphere(lag(pc.ubicacion) OVER w, pc.ubicacion) AS d_puntos
     FROM eventos e JOIN envios en ON en.id = e.envio_id JOIN rutas r ON r.id = en.ruta_id
     JOIN puntos_control pc ON pc.id = e.punto_control_id
     LEFT JOIN ruta_puntos rp ON rp.ruta_id = en.ruta_id AND rp.punto_control_id = e.punto_control_id
     WHERE en.codigo LIKE 'PR-%'
     WINDOW w AS (PARTITION BY e.envio_id ORDER BY e.recibido_en, e.id)
     ORDER BY e.envio_id, e.recibido_en, e.id`);
  assert.equal(rows.length, conteo.creado, 'cada evento aceptado está persistido y nada más');

  const violaciones = [];
  const vio = (regla, ev) => violaciones.push(`${regla} en ${ev.codigo} (${ev.estado})`);
  let previo = null;
  const vistos = new Set();
  for (const ev of rows) {
    if (!previo || previo.envio_id !== ev.envio_id) { previo = null; vistos.clear(); }
    const idx = ESTADOS.indexOf(ev.estado);
    const idxPrev = previo ? ESTADOS.indexOf(previo.estado) : 0; // CREADO
    // BR-01 / BR-02
    const mismoTransito = ev.estado === 'EN_TRANSITO' && previo?.estado === 'EN_TRANSITO';
    if (mismoTransito) { if (vistos.has(`T|${ev.punto_control_id}`)) vio('BR-02', ev); }
    else if (idx <= idxPrev) vio('BR-02', ev);
    else if (!(idx === idxPrev + 1 || (previo?.estado === 'EN_TRANSITO' && ev.estado === 'EN_DISTRIBUCION'))) vio('BR-01', ev);
    if (ev.estado === 'EN_ADUANA' && !ev.internacional) vio('BR-01', ev);
    // BR-03
    if (previo?.estado === 'ENTREGADO') vio('BR-03', ev);
    // BR-04 / BR-05
    if (ev.registrado_en - ev.recibido_en > 2 * MIN) vio('BR-04 futuro', ev);
    if (previo && ev.registrado_en < previo.registrado_en) vio('BR-04 orden', ev);
    if (ev.recibido_en - ev.registrado_en > 24 * 60 * MIN) vio('BR-05', ev);
    // BR-08 / BR-10 / BR-15
    if (ev.d_punto > ev.radio_m) vio('BR-08', ev);
    if (ev.precision_m != null && ev.precision_m > 100) vio('BR-10', ev);
    if (!ev.activo) vio('BR-15', ev);
    // BR-11
    if (ev.orden == null || (previo && ev.orden < previo.orden)) vio('BR-11', ev);
    // BR-09 / BR-14
    if (previo) {
      const dt = Math.max((ev.registrado_en - previo.registrado_en) / 1000, 1);
      if (ev.d_prev > 500 && (ev.d_prev / dt) * 3.6 > 120) vio('BR-09', ev);
      if (ev.d_puntos > 165_000) vio('BR-14', ev);
    }
    if (ev.estado === 'EN_TRANSITO') vistos.add(`T|${ev.punto_control_id}`);
    previo = ev;
  }
  assert.deepEqual(violaciones, [], `0 violaciones esperadas en ${rows.length} eventos persistidos`);

  // El estado denormalizado del envío coincide con su último evento aceptado.
  const { rows: incoherentes } = await bd.pool.query(
    `SELECT en.codigo FROM envios en WHERE en.codigo LIKE 'PR-%' AND en.estado <> COALESCE(
       (SELECT e.estado FROM eventos e WHERE e.envio_id = en.id ORDER BY e.recibido_en DESC, e.id DESC LIMIT 1), 'CREADO')`);
  assert.deepEqual(incoherentes, []);
  // BR-16: cada rechazo con tipo dejó una alerta con su regla.
  const { rows: [a] } = await bd.pool.query("SELECT count(*)::int n FROM alertas WHERE envio_id IN (SELECT id FROM envios WHERE codigo LIKE 'PR-%') AND evento_id IS NULL");
  assert.ok(a.n > 0);
  t.diagnostic(`aceptados=${conteo.creado} rechazados=${conteo.rechazado} duplicados=${conteo.duplicado} alertas_de_rechazo=${a.n}`);
});
