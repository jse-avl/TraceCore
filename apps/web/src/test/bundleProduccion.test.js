import { describe, test, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Si hay un build de producción previo (npm run build), no debe contener credenciales ni datos demo.
// El CI y el flujo de calidad ejecutan `vite build` y este grep: ver docs/evidencias/logs.
const assets = join(import.meta.dirname, '../../dist/assets');

describe('El bundle de producción no incluye el modo demo (calidad #26)', () => {
  test.skipIf(!existsSync(assets))('dist no contiene la contraseña demo ni los datos del seed', () => {
    for (const f of readdirSync(assets).filter((n) => n.endsWith('.js'))) {
      const texto = readFileSync(join(assets, f), 'utf8');
      expect(texto, f).not.toContain('tracecore123');
      expect(texto, f).not.toContain('supervisor@tracecore.test');
      expect(texto, f).not.toContain('PTY-BALBOA');
    }
  });
});
