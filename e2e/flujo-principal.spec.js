// e2e del flujo principal del outcome (AC-45) contra la API real y el build de producción de la web.
// Mapa a criterios de aceptación (docs/specs/test-plan.md y quality.md):
//   AC-33 login por rol · AC-21 escaneo QR · AC-22 GPS · AC-25/26/27 cliente en vivo (NFT-01 < 1 min)
//   AC-23 + BR-08 rechazo 422 · AC-47 alerta · AC-34 correo en Mailpit · AC-28/29 supervisor · AC-38..40 informe
/* global document, window */
import { test, expect } from '@playwright/test';
import { URL_API, URL_MAILPIT } from './lib/entorno.js';
import { esperarCorreoDeAlerta, textoDelCorreo } from './lib/mailpit.js';
import { buscarCodigo, entradasLineaTiempo, escanearConCamara, iniciarSesion, tokenApi } from './lib/ui.js';

test.describe.configure({ mode: 'serial' });

test.describe('Login por rol (AC-33)', () => {
  for (const [rol, titulo] of [['operador', 'Escanear envío'], ['cliente', 'Mis envíos'], ['supervisor', 'Panel de supervisión']]) {
    test(`el ${rol} entra a su pantalla de inicio`, async ({ page }) => {
      await iniciarSesion(page, rol);
      await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible();
      // sin modo demo: ningún aviso de datos ficticios
      await expect(page.getByText('Modo demostración')).toHaveCount(0);
    });
  }

  test('credenciales incorrectas no abren sesión', async ({ page }) => {
    await iniciarSesion(page, 'operador', { clave: 'incorrecta123', esperarInicio: false });
    await expect(page.getByText('Acceso no concedido')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('un rol no entra a pantallas de otro rol', async ({ page }) => {
    await iniciarSesion(page, 'cliente');
    await page.goto('/supervisor');
    await expect(page.getByRole('heading', { name: /Acceso restringido \(403\)/ })).toBeVisible();
    await expect(page.getByTestId('mapa-envio')).toHaveCount(0);
  });
});

test.describe('Flujo principal (AC-45): operador → cliente → alerta → supervisor', () => {
  let ctxCliente;
  let pagCliente;
  let ctxSupervisor;
  let pagSupervisor;
  let entradasAntes;
  let registroEn;

  test.beforeAll(async ({ browser }) => {
    const opciones = { permissions: ['geolocation', 'camera'], geolocation: { latitude: 9.355, longitude: -79.896, accuracy: 10 } };
    ctxCliente = await browser.newContext(opciones);
    pagCliente = await ctxCliente.newPage();
    ctxSupervisor = await browser.newContext(opciones);
    pagSupervisor = await ctxSupervisor.newPage();
  });
  test.afterAll(async () => {
    await ctxCliente?.close();
    await ctxSupervisor?.close();
  });

  test('el cliente abre el detalle de TC-0001 con mapa y línea de tiempo (AC-25, AC-26)', async () => {
    await iniciarSesion(pagCliente, 'cliente');
    await pagCliente.getByRole('link', { name: 'Ver envío TC-0001' }).click();
    await expect(pagCliente.getByTestId('mapa-envio')).toBeVisible();
    await expect(pagCliente.locator('.leaflet-container')).toBeVisible();
    await expect(pagCliente.getByText('En vivo')).toBeVisible({ timeout: 20_000 });
    await expect(entradasLineaTiempo(pagCliente).first()).toBeVisible();
    entradasAntes = await entradasLineaTiempo(pagCliente).count();
    expect(entradasAntes).toBeGreaterThanOrEqual(2); // eventos del seed
  });

  test('el operador escanea el QR y registra el evento con GPS simulado (AC-21, AC-22)', async ({ page }) => {
    await iniciarSesion(page, 'operador');
    await escanearConCamara(page, 'TC-0001');
    await expect(page.getByText('Siguiente estado sugerido:')).toBeVisible();
    await page.getByRole('link', { name: /^Registrar / }).click();

    await page.getByLabel('Punto de control').selectOption({ index: 1 }); // COL-FZ: ruta Colón → Panamá, 2.º punto
    await page.getByRole('button', { name: 'Capturar GPS' }).click();
    await expect(page.getByText('Precisión: 10 m')).toBeVisible();
    await expect(page.getByText('9.355, -79.896')).toBeVisible();

    test.info().annotations.push({ type: 'registro', description: new Date().toISOString() });
    registroEn = Date.now();
    await page.getByRole('button', { name: 'Confirmar registro' }).click();
    await expect(page.getByText('Evento registrado correctamente')).toBeVisible();
  });

  test('el cliente ve el nuevo evento en vivo en menos de 1 minuto sin recargar (AC-27, NFT-01)', async () => {
    await expect(async () => {
      expect(await entradasLineaTiempo(pagCliente).count()).toBe(entradasAntes + 1);
    }).toPass({ timeout: 60_000, intervals: [250] });
    const segundos = (Date.now() - registroEn) / 1000;
    expect(segundos).toBeLessThan(60);
    await expect(entradasLineaTiempo(pagCliente).first()).toContainText('En aduana');
    test.info().annotations.push({ type: 'latencia-s', description: segundos.toFixed(2) });
  });

  test('un evento incoherente se rechaza con 422/BR-08 y se explica al operador (AC-23)', async ({ page }) => {
    await iniciarSesion(page, 'operador');
    await page.goto('/operador/registrar?codigo=TC-0001');
    await expect(page.getByLabel('Punto de control')).toBeVisible();
    await page.getByLabel('Punto de control').selectOption({ index: 1 }); // COL-FZ, el último punto visitado
    await page.getByRole('button', { name: /Simular 1,6 km lejos/ }).click();
    await page.getByRole('button', { name: 'Confirmar registro' }).click();
    await expect(page.getByText('Validación rechazada')).toBeVisible();
    await expect(page.locator('.tc-badge', { hasText: 'BR-08' })).toBeVisible();
  });

  test('la API responde 422 BR-08 a un GPS lejano del punto de control (AC-47)', async ({ request }) => {
    const token = await tokenApi(request, 'operador', URL_API);
    const cab = { Authorization: `Bearer ${token}` };
    const ruta = await (await request.get(`${URL_API}/envios/TC-0001`, { headers: cab })).json();
    const rutas = await (await request.get(`${URL_API}/rutas`, { headers: cab })).json();
    const fz = rutas.find((r) => r.id === ruta.ruta_id)?.puntos.find((p) => p.codigo === 'COL-FZ');
    expect(fz).toBeTruthy();
    const r = await request.post(`${URL_API}/envios/TC-0001/eventos`, {
      headers: cab,
      data: { estado: 'EN_DISTRIBUCION', punto_control_id: fz.punto_control_id ?? fz.id, ubicacion: { lat: Number(fz.lat) + 0.02, lng: Number(fz.lng), precision_m: 10 }, registrado_en: new Date().toISOString() },
    });
    expect(r.status()).toBe(422);
    const { error } = await r.json();
    expect(error.codigo).toBe('BR-08');
    expect(error.alerta_id).toBeTruthy(); // el rechazo genera la alerta que verá el supervisor
  });

  test('el cliente recibe el correo de la alerta en Mailpit en menos de 1 minuto (AC-34)', async () => {
    const correo = await esperarCorreoDeAlerta(
      { tipo: 'INCONSISTENCIA', codigo: 'TC-0001', para: 'cliente@tracecore.test' },
      { urlBase: URL_MAILPIT, timeoutMs: 60_000 },
    );
    expect(correo, 'no llegó el correo de la alerta INCONSISTENCIA a Mailpit').not.toBeNull();
    const texto = await textoDelCorreo(correo.ID, { urlBase: URL_MAILPIT });
    expect(texto).toContain('BR-08');
    expect(texto).toContain('TC-0001');
  });

  test('el supervisor ve la alerta de inconsistencia en la bandeja y el dashboard (AC-28, AC-29)', async () => {
    await iniciarSesion(pagSupervisor, 'supervisor');
    await expect(pagSupervisor.getByRole('heading', { name: 'Panel de supervisión' })).toBeVisible();
    await expect(pagSupervisor.getByText('Alertas abiertas').first()).toBeVisible();
    await expect(pagSupervisor.getByText('Demora promedio por punto de control')).toBeVisible();

    await pagSupervisor.getByRole('link', { name: 'Alertas' }).first().click();
    const alerta = pagSupervisor.getByRole('article', { name: /Alerta INCONSISTENCIA del envío TC-0001/ }).first();
    await expect(alerta).toBeVisible();
    await expect(alerta).toContainText('BR-08');

    await alerta.getByRole('button', { name: /Reconocer/ }).click();
    await expect(pagSupervisor.getByRole('article', { name: /Alerta INCONSISTENCIA del envío TC-0001/ }).first()).toContainText('reconocida');
  });

  test('el supervisor ve el detalle con el evento nuevo (AC-26)', async () => {
    await pagSupervisor.goto('/supervisor/envios/TC-0001');
    await expect(pagSupervisor.getByTestId('mapa-envio')).toBeVisible();
    await expect(entradasLineaTiempo(pagSupervisor).first()).toContainText('En aduana');
  });

  test('el supervisor genera la vista previa y exporta el informe (AC-38, AC-39, AC-40)', async () => {
    await pagSupervisor.goto('/supervisor/informes');
    await pagSupervisor.getByRole('button', { name: 'Vista previa' }).click();
    await expect(pagSupervisor.getByLabel('Resumen del informe')).toBeVisible();
    await expect(pagSupervisor.getByRole('cell', { name: 'TC-0001' })).toBeVisible();
    for (const [boton, ext] of [['PDF', 'pdf'], ['Excel', 'xlsx']]) {
      const [descarga] = await Promise.all([pagSupervisor.waitForEvent('download'), pagSupervisor.getByRole('button', { name: boton }).click()]);
      expect(descarga.suggestedFilename()).toMatch(new RegExp(`\\.${ext}$`));
    }
  });
});

test.describe('Celular a 360 px (AC-33)', () => {
  test.use({ viewport: { width: 360, height: 740 } });
  test('el operador usa la PWA sin desbordar horizontalmente', async ({ page }) => {
    await iniciarSesion(page, 'operador');
    await buscarCodigo(page, 'TC-0001');
    const desborda = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(desborda).toBe(false);
  });
});
