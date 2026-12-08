// Lanza Playwright con la suite pedida: `flujo` (AC-45) o `capturas` (AC-46).
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const SUITES = { flujo: 'flujo', capturas: 'capturas' };

export function entornoSuite(suite, base = process.env) {
  if (!SUITES[suite]) throw new Error(`Suite desconocida: ${suite} (usa ${Object.keys(SUITES).join(' o ')})`);
  return { ...base, E2E_SUITE: suite };
}

if (process.argv[1]?.endsWith('ejecutar.js')) {
  const cwd = fileURLToPath(new URL('..', import.meta.url));
  const entorno = entornoSuite(process.argv[2]);
  const r = spawnSync('npx', ['playwright', 'test', ...process.argv.slice(3)], { cwd, env: entorno, stdio: 'inherit', shell: true });
  process.exit(r.status ?? 1);
}
