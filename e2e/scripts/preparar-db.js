// Deja la base de pruebas en estado conocido: (opcional) levanta postgis con docker compose,
// vacía el esquema, migra y siembra los datos de demo. Se ejecuta antes de la API en cada corrida e2e.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PUERTO_MAILPIT, PUERTO_SMTP, RAIZ, URL_BD, URL_MAILPIT } from '../lib/entorno.js';
import { aplicar, conectar } from '../../apps/api/db/runner.js';

const dbDir = fileURLToPath(new URL('../../apps/api/db/', import.meta.url));

function levantarDocker() {
  if (process.env.E2E_BD_EXTERNA === '1') return; // CI: servicio postgis ya disponible
  const puerto = new URL(URL_BD).port || '5432';
  const r = spawnSync('docker', ['compose', '-p', 'tracecore-e2e', 'up', '-d', '--wait', 'db', 'mailpit'], {
    cwd: RAIZ,
    stdio: 'inherit',
    env: { ...process.env, DB_PORT: puerto, SMTP_PORT: String(PUERTO_SMTP), MAILPIT_PORT: String(PUERTO_MAILPIT) },
  });
  if (r.status !== 0) throw new Error('No se pudo levantar la base con docker compose (¿Docker en ejecución?)');
}

/** Vacía el buzón de Mailpit para que las pruebas solo vean correos de esta corrida. */
async function vaciarBuzon() {
  for (let i = 0; i < 20; i++) {
    try {
      const r = await fetch(`${URL_MAILPIT}/api/v1/messages`, { method: 'DELETE' });
      if (r.ok) return;
    } catch {
      /* Mailpit aún arrancando */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Mailpit no responde en ${URL_MAILPIT}`);
}

export async function prepararBase() {
  levantarDocker();
  await vaciarBuzon();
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

