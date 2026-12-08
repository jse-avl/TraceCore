/** Configuración de la API a partir de variables de entorno (ver .env.example). */
export function cargarConfig(env = process.env) {
  if (env.NODE_ENV === 'production' && !env.JWT_SECRET) {
    throw new Error('JWT_SECRET es obligatorio en producción');
  }
  return {
    port: Number(env.PORT ?? 3000),
    databaseUrl: env.DATABASE_URL ?? 'postgres://tracecore:tracecore@localhost:5432/tracecore',
    jwtSecret: env.JWT_SECRET ?? 'dev-secret',
    jwtExpira: env.JWT_EXPIRA ?? '8h',
    loginMaxIntentos: Number(env.LOGIN_MAX_INTENTOS ?? 5),
    loginVentanaMs: Number(env.LOGIN_VENTANA_MS ?? 15 * 60 * 1000),
  };
}
