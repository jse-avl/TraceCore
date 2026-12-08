export class ApiError extends Error {
  constructor(status, codigo, mensaje) {
    super(mensaje || `Error HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.codigo = codigo;
  }
}

export function crearClienteApi({ apiUrl, token, fetchImpl = fetch }) {
  const base = apiUrl.replace(/\/$/, '');

  return {
    async request(path, { method = 'GET', query, body } = {}) {
      const url = new URL(`${base}${path}`);
      if (query) {
        for (const [key, value] of Object.entries(query)) {
          if (value !== undefined && value !== null && value !== '') {
            url.searchParams.set(key, String(value));
          }
        }
      }

      const headers = { Accept: 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      if (body !== undefined) headers['Content-Type'] = 'application/json';

      let res;
      try {
        res = await fetchImpl(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
        });
      } catch (err) {
        throw new Error(`No se pudo conectar a la API de TraceCore: ${err.message}`);
      }

      const contentType = res.headers.get('content-type') || '';
      const esJson = contentType.includes('application/json');
      const payload = esJson ? await res.json().catch(() => null) : await res.text().catch(() => '');

      if (!res.ok) {
        const codigo = payload?.error?.codigo;
        const mensaje = payload?.error?.mensaje || (typeof payload === 'string' ? payload : null) || `Error HTTP ${res.status}`;
        throw new ApiError(res.status, codigo, mensaje);
      }

      return payload;
    },
  };
}
