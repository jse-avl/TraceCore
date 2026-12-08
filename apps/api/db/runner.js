// Runner simple de SQL con tabla de control (sin dependencias de ORM).
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';

/** Lista los .sql de un directorio en orden alfabético. */
export async function listarScripts(dir) {
  return (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
}

/**
 * Aplica los scripts pendientes de `dir`, registrándolos en `tabla`.
 * Cada script corre en su propia transacción. Devuelve los nombres aplicados.
 */
export async function aplicar({ dir, tabla, databaseUrl, log = console.log }) {
  if (!/^[a-z_]+$/.test(tabla)) throw new Error('Nombre de tabla de control inválido');
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  const aplicados = [];
  try {
    await client.query(
      `CREATE TABLE IF NOT EXISTS ${tabla} (nombre text PRIMARY KEY, aplicada_en timestamptz NOT NULL DEFAULT now())`,
    );
    const hechos = new Set((await client.query(`SELECT nombre FROM ${tabla}`)).rows.map((r) => r.nombre));
    for (const archivo of await listarScripts(dir)) {
      if (hechos.has(archivo)) continue;
      const sql = await readFile(join(dir, archivo), 'utf8');
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query(`INSERT INTO ${tabla} (nombre) VALUES ($1)`, [archivo]);
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw new Error(`Falló ${archivo}: ${err.message}`);
      }
      aplicados.push(archivo);
      log(`aplicado: ${archivo}`);
    }
    if (aplicados.length === 0) log('sin cambios');
  } finally {
    await client.end();
  }
  return aplicados;
}
