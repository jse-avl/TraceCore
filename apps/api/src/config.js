/** `CORS_ORIGINS`: lista separada por comas de orígenes permitidos, o `*` para cualquiera (solo desarrollo). */
export function parsearOrigenes(valor) {
  if (!valor) return ['http://localhost:5173', 'http://127.0.0.1:5173'];
  if (valor.trim() === '*') return '*';
  return valor.split(',').map((o) => o.trim()).filter(Boolean);
}

/** Valor de ejemplo de `.env.example`: nunca válido en producción. */
const SECRETO_EJEMPLO = 'cambia-esto-en-produccion';

/** Configuración de la API a partir de variables de entorno (ver .env.example). */
export function cargarConfig(env = process.env) {
  if (env.NODE_ENV === 'production' && (!env.JWT_SECRET || env.JWT_SECRET === SECRETO_EJEMPLO)) {
    throw new Error('JWT_SECRET es obligatorio en producción y no puede ser el valor de ejemplo de .env.example');
  }
  return {
    port: Number(env.PORT ?? 3000),
    databaseUrl: env.DATABASE_URL ?? 'postgres://tracecore:tracecore@localhost:5432/tracecore',
    corsOrigins: parsearOrigenes(env.CORS_ORIGINS),
    jwtSecret: env.JWT_SECRET ?? 'dev-secret',
    jwtExpira: env.JWT_EXPIRA ?? '8h',
    loginMaxIntentos: Number(env.LOGIN_MAX_INTENTOS ?? 5),
    loginVentanaMs: Number(env.LOGIN_VENTANA_MS ?? 15 * 60 * 1000),
  };
}
