import pg from 'pg';

/** Crea el pool de PostgreSQL/PostGIS. */
export function crearPool(databaseUrl) {
  return new pg.Pool({ connectionString: databaseUrl, max: Number(process.env.DB_POOL_MAX ?? 20) });
}

/** Ejecuta `fn(client)` dentro de una transacción; hace rollback si lanza. */
export async function conTransaccion(db, fn) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const resultado = await fn(client);
    await client.query('COMMIT');
    return resultado;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
