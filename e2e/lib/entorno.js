// Constantes y utilidades puras del entorno e2e (probadas en lib/*.test.js).
import { fileURLToPath } from 'node:url';

export const RAIZ = fileURLToPath(new URL('../../', import.meta.url));

export const PUERTO_API = Number(process.env.E2E_API_PORT ?? 3000);
// El proxy de apps/web/vite.config.js apunta a :3000, por eso la web de pruebas sale por el proxy de `vite preview`.
export const PUERTO_WEB = Number(process.env.E2E_WEB_PORT ?? 5173);
export const URL_WEB = `http://localhost:${PUERTO_WEB}`;
export const URL_API = `http://localhost:${PUERTO_API}/api/v1`;

/** Base local de pruebas: puerto distinto al de desarrollo para no pisar datos. En CI llega por E2E_DATABASE_URL. */
export const URL_BD = process.env.E2E_DATABASE_URL ?? 'postgres://tracecore:tracecore@localhost:55432/tracecore';

// Mailpit (SMTP + API HTTP). Local: puertos altos para no chocar con un Mailpit de desarrollo; en CI se usan 1025/8025.
export const PUERTO_SMTP = Number(process.env.E2E_SMTP_PORT ?? 51025);
export const PUERTO_MAILPIT = Number(process.env.E2E_MAILPIT_PORT ?? 58025);
export const URL_MAILPIT = `http://localhost:${PUERTO_MAILPIT}`;

export const CLAVE_DEMO = 'tracecore123';

/** Usuarios del seed (apps/api/db/seeds/001_demo.sql). */
export const USUARIOS = {
  operador: { email: 'operador@tracecore.test', ruta: '/operador' },
  cliente: { email: 'cliente@tracecore.test', ruta: '/cliente' },
  supervisor: { email: 'supervisor@tracecore.test', ruta: '/supervisor' },
};

/** Fecha local AAAA-MM-DD (convención de docs/evidencias/README.md). */
export function fechaHoy(ahora = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${ahora.getFullYear()}-${p(ahora.getMonth() + 1)}-${p(ahora.getDate())}`;
}

export function slug(texto) {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Nombre de captura: `<fecha>-<rol>-<pantalla>.png` (AC-46); la pantalla lleva el dispositivo al final. */
export function nombreCaptura({ fecha, rol, pantalla, dispositivo }) {
  if (!['operador', 'cliente', 'supervisor'].includes(rol)) throw new Error(`Rol desconocido: ${rol}`);
  if (!['escritorio', 'celular'].includes(dispositivo)) throw new Error(`Dispositivo desconocido: ${dispositivo}`);
  return `${fecha}-${rol}-${slug(pantalla)}-${dispositivo}.png`;
}

/** Pantallas por rol según docs/specs/ux-ui.md (UX-O1..O5, UX-C1..C4, UX-S1..S5). */
export const PANTALLAS = {
  operador: ['UX-O1 inicio de sesion', 'UX-O2 escanear', 'UX-O3 registrar estado', 'UX-O4 resultado', 'UX-O5 cola sin conexion'],
  cliente: ['UX-C1 inicio de sesion', 'UX-C2 mis envios', 'UX-C3 detalle de envio', 'UX-C4 preferencias de avisos'],
  supervisor: ['UX-S1 dashboard', 'UX-S2 envios', 'UX-S3 alertas', 'UX-S4 detalle de envio', 'UX-S5 informes'],
};

/** ¿El archivo es una captura generada por `npm run capturas`? (se reemplazan en cada corrida) */
export function esCapturaAutomatica(archivo) {
  return /^\d{4}-\d{2}-\d{2}-(operador|cliente|supervisor)-[a-z0-9-]+-(escritorio|celular)\.png$/.test(archivo);
}
