const DEFAULT_API_URL = 'http://localhost:3000/api/v1';

export function leerConfig(env = process.env) {
  const apiUrl = (env.TRACECORE_API_URL || DEFAULT_API_URL).replace(/\/$/, '');
  const token = env.TRACECORE_API_TOKEN || '';
  return { apiUrl, token };
}

export function afirmarConfigSegura(config) {
  if (!config.token) {
    throw new Error('TRACECORE_API_TOKEN no configurado. Define un JWT de servicio con rol supervisor.');
  }
  return config;
}

export function descripcionConfigSegura(config) {
  return {
    apiUrl: config.apiUrl,
    tokenConfigurado: Boolean(config.token),
  };
}
