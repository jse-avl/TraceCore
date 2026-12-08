import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';

const DATABASE_URL = process.env.DATABASE_URL;

test('AC-65: migración y seed reproducibles en PostGIS', { skip: !DATABASE_URL && 'DATABASE_URL no definida' }, async () => {
  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();
  try {
    const ext = await client.query(
      "SELECT extname FROM pg_extension WHERE extname IN ('postgis','pgcrypto') ORDER BY extname",
    );
    assert.deepEqual(ext.rows.map((r) => r.extname), ['pgcrypto', 'postgis']);

    // Sin totales fijos (otros PR amplían el seed): solo que haya filas e integridad referencial.
    const filas = await client.query(`
      SELECT
        (SELECT count(*)::int FROM usuarios) AS usuarios,
        (SELECT count(*)::int FROM puntos_control) AS puntos_control,
        (SELECT count(*)::int FROM rutas) AS rutas,
        (SELECT count(*)::int FROM envios) AS envios
    `);
    for (const [tabla, n] of Object.entries(filas.rows[0])) assert.ok(n > 0, `${tabla} sin filas`);

    const huerfanos = await client.query(`
      SELECT
        (SELECT count(*)::int FROM envios e WHERE NOT EXISTS (SELECT 1 FROM usuarios u WHERE u.id = e.cliente_id)) AS envios_sin_cliente,
        (SELECT count(*)::int FROM envios e WHERE NOT EXISTS (SELECT 1 FROM rutas r WHERE r.id = e.ruta_id)) AS envios_sin_ruta,
        (SELECT count(*)::int FROM eventos v WHERE NOT EXISTS (SELECT 1 FROM envios e WHERE e.id = v.envio_id)) AS eventos_sin_envio,
        (SELECT count(*)::int FROM ruta_puntos rp WHERE NOT EXISTS (SELECT 1 FROM puntos_control p WHERE p.id = rp.punto_control_id)) AS ruta_puntos_sin_punto
    `);
    assert.deepEqual(Object.values(huerfanos.rows[0]), [0, 0, 0, 0]);

    const roles = await client.query('SELECT DISTINCT rol::text FROM usuarios ORDER BY 1');
    assert.deepEqual(roles.rows.map((r) => r.rol), ['cliente', 'operador', 'supervisor']);

    const geom = await client.query(`
      SELECT
        (SELECT count(*) FROM puntos_control WHERE NOT ST_IsValid(ubicacion) OR ST_SRID(ubicacion) <> 4326) AS puntos_invalidos,
        (SELECT count(*) FROM rutas WHERE trayecto IS NOT NULL AND (NOT ST_IsValid(trayecto) OR ST_SRID(trayecto) <> 4326)) AS rutas_invalidas,
        (SELECT count(*) FROM eventos WHERE NOT ST_IsValid(ubicacion) OR ST_SRID(ubicacion) <> 4326) AS eventos_invalidos
    `);
    assert.deepEqual(geom.rows[0], { puntos_invalidos: '0', rutas_invalidas: '0', eventos_invalidos: '0' });

    const hash = await client.query(
      "SELECT (password_hash LIKE '$2a$%' OR password_hash LIKE '$2b$%') AS bcrypt, password_hash = crypt('tracecore123', password_hash) AS ok FROM usuarios ORDER BY email",
    );
    for (const row of hash.rows) {
      assert.equal(row.bcrypt, true);
      assert.equal(row.ok, true);
    }

    const alertas = await client.query(
      "SELECT column_name FROM information_schema.columns WHERE table_name = 'alertas' AND column_name IN ('notificada_correo_en','notificada_push_en','intentos_notificacion') ORDER BY column_name",
    );
    assert.deepEqual(alertas.rows.map((r) => r.column_name), [
      'intentos_notificacion',
      'notificada_correo_en',
      'notificada_push_en',
    ]);
  } finally {
    await client.end();
  }
});
