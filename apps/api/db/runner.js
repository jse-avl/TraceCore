// Runner simple de SQL con tabla de control (sin dependencias de ORM).
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';

/** Lista los .sql de un directorio en orden alfabético. */
export async function listarScripts(dir) {
  return (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
}

const espera = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Conecta con reintentos y retroceso exponencial (la BD puede estar reiniciándose). */
export async function conectar(databaseUrl, { intentos = 8, baseMs = 500, maxMs = 5000, log = console.log } = {}) {
  for (let i = 1; ; i++) {
    const client = new pg.Client({ connectionString: databaseUrl });
    try {
      await client.connect();
      return client;
    } catch (err) {
      await client.end().catch(() => {});
      if (i >= intentos) throw new Error(`No se pudo conectar a la base de datos tras ${i} intentos: ${err.message}`);
      const ms = Math.min(baseMs * 2 ** (i - 1), maxMs);
      log(`BD no disponible (${err.code ?? err.message}); reintento ${i}/${intentos - 1} en ${ms} ms`);
      await espera(ms);
    }
  }
}

/**
 * Aplica los scripts pendientes de `dir`, registrándolos en `tabla`.
 * Cada script corre en su propia transacción. Devuelve los nombres aplicados.
 */
export async function aplicar({ dir, tabla, databaseUrl, log = console.log }) {
  if (!/^[a-z_]+$/.test(tabla)) throw new Error('Nombre de tabla de control inválido');
  const client = await conectar(databaseUrl, { log });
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
