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

    const counts = await client.query(`
      SELECT
        (SELECT count(*)::int FROM usuarios) AS usuarios,
        (SELECT count(*)::int FROM puntos_control) AS puntos_control,
        (SELECT count(*)::int FROM rutas) AS rutas,
        (SELECT count(*)::int FROM envios) AS envios,
        (SELECT count(*)::int FROM ruta_puntos) AS ruta_puntos,
        (SELECT count(*)::int FROM eventos) AS eventos,
        (SELECT count(*)::int FROM alertas) AS alertas
    `);
    assert.deepEqual(counts.rows[0], {
      usuarios: 3,
      puntos_control: 8,
      rutas: 3,
      envios: 3,
      ruta_puntos: 10,
      eventos: 6,
      alertas: 1,
    });

    const roles = await client.query('SELECT rol::text FROM usuarios ORDER BY email');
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
