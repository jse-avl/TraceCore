import { defineConfig, devices } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { crearY4M } from './lib/qr-y4m.js';
import { PUERTO_API, PUERTO_SMTP, PUERTO_WEB, RAIZ, URL_BD, URL_WEB } from './lib/entorno.js';

const enCI = Boolean(process.env.CI);
const dirReporte = process.env.E2E_REPORTE ?? fileURLToPath(new URL('../docs/evidencias/pruebas/playwright-report', import.meta.url));

// Cámara falsa de Chromium: transmite el QR del envío TC-0001 para ejercitar el escaneo real (AC-21).
const dirResultados = fileURLToPath(new URL('./.resultados/', import.meta.url));
const qrVideo = `${dirResultados}qr-tc-0001.y4m`;
mkdirSync(dirResultados, { recursive: true });
writeFileSync(qrVideo, crearY4M('TC-0001'));

export default defineConfig({
  testDir: '.',
  testMatch: process.env.E2E_SUITE === 'capturas' ? 'capturas.spec.js' : 'flujo-principal.spec.js',
  fullyParallel: false,
  workers: 1,
  retries: enCI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { outputFolder: dirReporte, open: 'never' }]],
  outputDir: `${dirResultados}pw`,
  use: {
    baseURL: URL_WEB,
    locale: 'es-PA',
    timezoneId: 'America/Panama',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    permissions: ['geolocation', 'camera'],
    geolocation: { latitude: 9.355, longitude: -79.896, accuracy: 10 },
    launchOptions: {
      args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${qrVideo}`],
    },
    ...devices['Desktop Chrome'],
  },
  webServer: [
    {
      // Prepara la base (migración + seed) y arranca la API real, sin modo demo.
      command: 'node e2e/scripts/preparar-db.js && node apps/api/src/server.js',
      cwd: RAIZ,
      url: `http://localhost:${PUERTO_API}/health`,
      reuseExistingServer: false,
      timeout: 180_000,
      env: {
        DATABASE_URL: URL_BD,
        PORT: String(PUERTO_API),
        JWT_SECRET: 'e2e-secreto',
        LOGIN_MAX_INTENTOS: '1000',
        CORS_ORIGINS: URL_WEB,
        E2E_DATABASE_URL: URL_BD,
        SMTP_HOST: 'localhost',
        SMTP_PORT: String(PUERTO_SMTP),
        SMTP_FROM: 'alertas@tracecore.local',
        PORTAL_URL: URL_WEB,
        E2E_BD_EXTERNA: process.env.E2E_BD_EXTERNA ?? '',
      },
    },
    {
      // Build de producción (sin respaldo de datos ficticios) servido con proxy a la API.
      command: `npm run build -w apps/web && npm run preview -w apps/web -- --port ${PUERTO_WEB} --strictPort`,
      cwd: RAIZ,
      url: URL_WEB,
      reuseExistingServer: false,
      timeout: 240_000,
    },
  ],
});
