// Arranque de producción: migra, siembra (opcional) y levanta la API. Todo idempotente:
// los runners registran lo aplicado en schema_migrations / schema_seeds, así que reiniciar no duplica nada.
import { fileURLToPath } from 'node:url';
import { aplicar } from '../db/runner.js';

const DIR_MIGRACIONES = fileURLToPath(new URL('../db/migrations', import.meta.url));
const DIR_SEEDS = fileURLToPath(new URL('../db/seeds', import.meta.url));

/** `SEED_DEMO=true` siembra los usuarios y envíos de demostración (solo para demos, no para datos reales). */
export const sembrarDemo = (env = process.env) => env.SEED_DEMO === 'true';

/**
 * Prepara la base de datos antes de servir tráfico. Si falla, lanza: el servicio no arranca
 * a medias y el hosting lo muestra como fallido en lugar de servir con un esquema incompleto.
 */
export async function prepararBaseDeDatos({ env = process.env, aplicarScripts = aplicar, log = console.log } = {}) {
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL es obligatorio para arrancar');
  const migraciones = await aplicarScripts({ dir: DIR_MIGRACIONES, tabla: 'schema_migrations', databaseUrl, log });
  let seeds = [];
  if (sembrarDemo(env)) {
    seeds = await aplicarScripts({ dir: DIR_SEEDS, tabla: 'schema_seeds', databaseUrl, log });
  } else {
    log('SEED_DEMO distinto de "true": seed omitido');
  }
  return { migraciones, seeds };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await prepararBaseDeDatos();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
  await import('../src/server.js');
}
