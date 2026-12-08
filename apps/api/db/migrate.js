import { fileURLToPath } from 'node:url';
import { aplicar } from './runner.js';

const dir = fileURLToPath(new URL('./migrations', import.meta.url));
const databaseUrl = process.env.DATABASE_URL ?? 'postgres://tracecore:tracecore@localhost:5432/tracecore';

aplicar({ dir, tabla: 'schema_migrations', databaseUrl }).catch((err) => {
  console.error(err.message);
  process.exit(1);
});
