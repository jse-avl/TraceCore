// Deja la base de pruebas en estado conocido: (opcional) levanta postgis con docker compose,
// vacía el esquema, migra y siembra los datos de demo. Se ejecuta antes de la API en cada corrida e2e.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { RAIZ, URL_BD } from '../lib/entorno.js';
import { aplicar, conectar } from '../../apps/api/db/runner.js';

const dbDir = fileURLToPath(new URL('../../apps/api/db/', import.meta.url));

function levantarDocker() {
  if (process.env.E2E_BD_EXTERNA === '1') return; // CI: servicio postgis ya disponible
  const puerto = new URL(URL_BD).port || '5432';
  const r = spawnSync('docker', ['compose', '-p', 'tracecore-e2e', 'up', '-d', '--wait', 'db'], {
    cwd: RAIZ,
    stdio: 'inherit',
    env: { ...process.env, DB_PORT: puerto },
  });
  if (r.status !== 0) throw new Error('No se pudo levantar la base con docker compose (¿Docker en ejecución?)');
}

export async function prepararBase() {
  levantarDocker();
  const client = await conectar(URL_BD);
  try {
    await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  } finally {
    await client.end();
  }
  await aplicar({ dir: `${dbDir}migrations`, tabla: 'schema_migrations', databaseUrl: URL_BD });
  await aplicar({ dir: `${dbDir}seeds`, tabla: 'schema_seeds', databaseUrl: URL_BD });
}

if (process.argv[1]?.endsWith('preparar-db.js')) {
  prepararBase().then(() => console.log('Base e2e lista (migrada y sembrada)')).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}

