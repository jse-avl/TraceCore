/* global document, window */
// Capturas automáticas por rol y dispositivo (AC-46): API real y datos del seed, sin modo demo.
// Guarda <fecha>-<rol>-<pantalla>-<dispositivo>.png en docs/evidencias/capturas/ (o CAPTURAS_DIR).
import { test, expect } from '@playwright/test';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { esCapturaAutomatica, fechaHoy, nombreCaptura } from './lib/entorno.js';
import { buscarCodigo, iniciarSesion } from './lib/ui.js';

const DIR = process.env.CAPTURAS_DIR ?? fileURLToPath(new URL('../docs/evidencias/capturas/', import.meta.url));
const FECHA = fechaHoy();
mkdirSync(DIR, { recursive: true });
// Reemplaza las capturas automáticas anteriores (otra fecha o pantallas ya inexistentes); no toca las manuales.
for (const archivo of readdirSync(DIR)) if (esCapturaAutomatica(archivo)) rmSync(`${DIR}${archivo}`);

const DISPOSITIVOS = {
  escritorio: { viewport: { width: 1280, height: 800 } },
  celular: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
};
const PERMISOS = { permissions: ['geolocation', 'camera'], geolocation: { latitude: 9.355, longitude: -79.896, accuracy: 10 } };

/** Espera a que no haya cargas pendientes y a que los teselas del mapa (si hay) terminen. */
async function estabilizar(page) {
  await page.waitForLoadState('networkidle').catch(() => {});
  if (await page.locator('.leaflet-container').count()) {
    await page.waitForFunction(() => !document.querySelector('.leaflet-tile:not(.leaflet-tile-loaded)'), null, { timeout: 15_000 }).catch(() => {});
  }
  await page.waitForTimeout(400);
}

for (const [dispositivo, ajustes] of Object.entries(DISPOSITIVOS)) {
  test.describe(`Capturas ${dispositivo} (AC-46)`, () => {
    test.describe.configure({ mode: 'serial' });
    let contexto;
    let page;

    const capturar = async (rol, pantalla) => {
      await estabilizar(page);
      await expect(page.getByText('Modo demostración')).toHaveCount(0); // nunca capturar datos ficticios
      await page.screenshot({ path: `${DIR}${nombreCaptura({ fecha: FECHA, rol, pantalla, dispositivo })}`, fullPage: true });
    };

    test.beforeEach(async ({ browser }) => {
      contexto = await browser.newContext({ ...ajustes, ...PERMISOS });
      page = await contexto.newPage();
    });
    test.afterEach(async () => {
      await contexto.close();
    });

    test('operador: UX-O1 a UX-O5', async () => {
      await page.goto('/login');
      await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();
      await capturar('operador', 'UX-O1 inicio de sesion');

      await iniciarSesion(page, 'operador');
      await buscarCodigo(page, 'TC-0001');
      await expect(page.getByText('Siguiente estado sugerido:')).toBeVisible();
      await capturar('operador', 'UX-O2 escanear');

      await page.getByRole('link', { name: /^Registrar / }).click();
      await page.getByLabel('Punto de control').selectOption({ index: 1 }); // COL-FZ
      await page.getByRole('button', { name: 'Capturar GPS' }).click();
      await expect(page.getByText('Precisión: 10 m')).toBeVisible();
      await capturar('operador', 'UX-O3 registrar estado');

      await page.getByRole('button', { name: /Simular 1,6 km lejos/ }).click();
      await page.getByRole('button', { name: 'Confirmar registro' }).click();
      await expect(page.locator('.tc-badge', { hasText: 'BR-08' })).toBeVisible();
      await page.evaluate(() => window.scrollTo(0, 0));
      await capturar('operador', 'UX-O4 resultado');

      await page.getByRole('button', { name: 'Coordenada del punto (10 m)' }).click();
      await page.getByRole('button', { name: 'Simular sin conexión' }).click();
      await page.getByRole('button', { name: 'Confirmar registro' }).click();
      await expect(page.getByText('Evento en cola sin conexión')).toBeVisible();
      await page.getByRole('link', { name: 'Ver cola sin conexión' }).click();
      await expect(page).toHaveURL(/\/operador\/cola$/);
      await capturar('operador', 'UX-O5 cola sin conexion');
    });

    test('cliente: UX-C1 a UX-C4', async () => {
      await page.goto('/login');
      await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();
      await capturar('cliente', 'UX-C1 inicio de sesion');

      await iniciarSesion(page, 'cliente');
      await expect(page.getByRole('link', { name: 'Ver envío TC-0001' })).toBeVisible();
      await capturar('cliente', 'UX-C2 mis envios');

      await page.getByRole('link', { name: 'Ver envío TC-0001' }).click();
      await expect(page.getByText('En vivo')).toBeVisible({ timeout: 20_000 });
      await expect(page.locator('.leaflet-container')).toBeVisible();
      await capturar('cliente', 'UX-C3 detalle de envio');

      await page.goto('/cliente/avisos');
      await expect(page.getByRole('heading', { name: 'Preferencias de avisos' })).toBeVisible();
      await capturar('cliente', 'UX-C4 preferencias de avisos');
    });

    test('supervisor: UX-S1 a UX-S5', async () => {
      await iniciarSesion(page, 'supervisor');
      await expect(page.getByRole('heading', { name: 'Panel de supervisión' })).toBeVisible();
      await expect(page.locator('canvas').first()).toBeVisible();
      await capturar('supervisor', 'UX-S1 dashboard');

      await page.goto('/supervisor/envios');
      await expect(page.getByRole('heading', { name: 'Gestión de envíos' })).toBeVisible();
      await capturar('supervisor', 'UX-S2 envios');

      await page.goto('/supervisor/alertas');
      await expect(page.getByRole('article', { name: /Alerta/ }).first()).toBeVisible();
      await capturar('supervisor', 'UX-S3 alertas');

      await page.goto('/supervisor/envios/TC-0001');
      await expect(page.getByText('En vivo')).toBeVisible({ timeout: 20_000 });
      await capturar('supervisor', 'UX-S4 detalle de envio');

      await page.goto('/supervisor/informes');
      await page.getByRole('button', { name: 'Vista previa' }).click();
      await capturar('supervisor', 'UX-S5 informes');
    });
  });
}
