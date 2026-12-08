// Smoke test contra una instancia desplegada: npm run smoke -- <url-de-la-api> [--web <url-del-web>]
// Verifica /health (con reintentos por el arranque en frío), login por rol y una lectura autenticada.
import { fileURLToPath } from 'node:url';

export const USUARIOS_DEMO = [
  { rol: 'supervisor', email: 'supervisor@tracecore.test' },
  { rol: 'operador', email: 'operador@tracecore.test' },
  { rol: 'cliente', email: 'cliente@tracecore.test' },
];

const espera = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Quita la barra final y un sufijo /api/v1 para aceptar tanto la raíz como VITE_API_URL. */
export function normalizarUrl(url) {
  return url.trim().replace(/\/+$/, '').replace(/\/api\/v1$/, '');
}

/** Espera a que la API responda 200 en /health; el plan gratis de Render tarda ~1 min en despertar. */
export async function esperarSalud(base, { fetchFn = fetch, intentos = 12, pausaMs = 10_000, dormir = espera } = {}) {
  let ultimo = 'sin respuesta';
  for (let i = 1; i <= intentos; i++) {
    try {
      const r = await fetchFn(`${base}/health`, { signal: AbortSignal.timeout(30_000) });
      if (r.ok) return (await r.json()).status === 'ok';
      ultimo = `HTTP ${r.status}`;
    } catch (err) {
      ultimo = err.message;
    }
    if (i < intentos) await dormir(pausaMs);
  }
  throw new Error(`/health no respondió 200 tras ${intentos} intentos (${ultimo})`);
}

/**
 * Ejecuta las comprobaciones y devuelve `[{ nombre, ok, detalle }]`. No lanza por fallos de
 * una comprobación: así el informe muestra todo lo que falla de una vez.
 */
export async function ejecutarSmoke(url, { web, password = 'tracecore123', fetchFn = fetch, ...opciones } = {}) {
  const base = normalizarUrl(url);
  const resultados = [];
  const anotar = (nombre, ok, detalle = '') => resultados.push({ nombre, ok, detalle });
  const peticion = (ruta, init = {}) =>
    fetchFn(`${base}/api/v1${ruta}`, { ...init, signal: AbortSignal.timeout(30_000) });

  try {
    await esperarSalud(base, { fetchFn, ...opciones });
    anotar('GET /health', true);
  } catch (err) {
    anotar('GET /health', false, err.message);
    return resultados; // sin API no tiene sentido seguir
  }

  const tokens = {};
  for (const { rol, email } of USUARIOS_DEMO) {
    try {
      const r = await peticion('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const cuerpo = await r.json().catch(() => ({}));
      const ok = r.ok && cuerpo.usuario?.rol === rol && Boolean(cuerpo.token);
      if (ok) tokens[rol] = cuerpo.token;
      anotar(`login ${rol}`, ok, ok ? '' : `HTTP ${r.status}`);
    } catch (err) {
      anotar(`login ${rol}`, false, err.message);
    }
  }

  if (tokens.supervisor) {
    for (const ruta of ['/envios', '/dashboards/resumen']) {
      try {
        const r = await peticion(ruta, { headers: { Authorization: `Bearer ${tokens.supervisor}` } });
        anotar(`GET ${ruta} (supervisor)`, r.ok, r.ok ? '' : `HTTP ${r.status}`);
      } catch (err) {
        anotar(`GET ${ruta} (supervisor)`, false, err.message);
      }
    }
  }

  if (web) {
    try {
      const r = await fetchFn(web, { signal: AbortSignal.timeout(30_000) });
      const html = r.ok ? await r.text() : '';
      anotar('web (HTML de la SPA)', r.ok && html.includes('<div id="root"'), r.ok ? '' : `HTTP ${r.status}`);
    } catch (err) {
      anotar('web (HTML de la SPA)', false, err.message);
    }
  }
  return resultados;
}

export function formatear(resultados) {
  return resultados.map((r) => `${r.ok ? 'OK   ' : 'FALLA'} ${r.nombre}${r.detalle ? ` — ${r.detalle}` : ''}`).join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const iw = args.indexOf('--web');
  const web = iw >= 0 ? args.splice(iw, 2)[1] : undefined;
  const url = args[0] ?? process.env.SMOKE_URL;
  if (!url) {
    console.error('Uso: npm run smoke -- <url-de-la-api> [--web <url-del-web>]');
    process.exit(2);
  }
  const resultados = await ejecutarSmoke(url, { web, password: process.env.SMOKE_PASSWORD ?? 'tracecore123' });
  console.log(formatear(resultados));
  process.exit(resultados.every((r) => r.ok) ? 0 : 1);
}
