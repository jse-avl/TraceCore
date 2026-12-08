// Acciones de interfaz compartidas por las suites e2e y de capturas (Playwright).
import { expect } from '@playwright/test';
import { CLAVE_DEMO, USUARIOS } from './entorno.js';

/** Inicia sesión con el formulario real (API real, sin acceso demo) y espera el inicio del rol. */
export async function iniciarSesion(page, rol, { clave = CLAVE_DEMO, esperarInicio = true } = {}) {
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill(USUARIOS[rol].email);
  await page.getByLabel('Contraseña').fill(clave);
  await page.getByRole('button', { name: 'Entrar' }).click();
  if (esperarInicio) await expect(page).toHaveURL(new RegExp(`${USUARIOS[rol].ruta}$`));
}

/** UX-O2: escanea el QR con la cámara falsa (video y4m con el QR de TC-0001) y espera el envío leído. */
export async function escanearConCamara(page, codigo) {
  await page.getByRole('button', { name: 'Activar cámara QR' }).click();
  await expect(page.locator('.tc-mono', { hasText: codigo }).first()).toBeVisible({ timeout: 30_000 });
}

/** Entrada manual del código (alternativa a la cámara). */
export async function buscarCodigo(page, codigo) {
  await page.getByLabel('Código manual del envío').fill(codigo);
  await page.getByRole('button', { name: 'Buscar' }).click();
  await expect(page.locator('.tc-mono', { hasText: codigo }).first()).toBeVisible();
}

/** Entradas de la línea de tiempo del detalle de envío (cliente o supervisor). */
export const entradasLineaTiempo = (page) => page.getByRole('list', { name: 'Línea de tiempo del envío' }).getByRole('listitem');

/** Token JWT por la API real, para comprobar contratos (422) sin pasar por la UI. */
export async function tokenApi(request, rol, urlApi) {
  const r = await request.post(`${urlApi}/auth/login`, { data: { email: USUARIOS[rol].email, password: CLAVE_DEMO } });
  expect(r.ok()).toBeTruthy();
  return (await r.json()).token;
}
