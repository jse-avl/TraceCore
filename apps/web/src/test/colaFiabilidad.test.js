import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import { encolarEventoOffline, leerColaOffline, sincronizarColaOffline } from '../services/colaOffline.js';
import { ApiError } from '../services/apiClient.js';
import { enviarEventoApi, esErrorReintentable, registrarEventoEnvio, SinConexionError } from '../services/operadorService.js';

const payload = (extra = {}) => ({
  estado: 'EN_TRANSITO',
  punto_control_id: '10000000-0000-4000-8000-000000000005',
  ubicacion: { lat: 9.355, lng: -79.896, precision_m: 10 },
  registrado_en: new Date().toISOString(),
  ...extra,
});
const respuesta = (status, cuerpo = {}) => new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } });
const enProduccion = () => {
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_MODO_DEMO', '');
};

describe('Fiabilidad del registro y la cola offline (calidad #35, AC-24)', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  test('producción: con la API caída (5xx) registrar NO responde éxito: lanza un error reintentable', async () => {
    enProduccion();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuesta(503)));
    const err = await registrarEventoEnvio('TC-0001', payload()).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(esErrorReintentable(err)).toBe(true);
    expect(localStorage.getItem('tracecore_demo_eventos')).toBeNull();
  });

  test('producción: un fallo de red también lanza error reintentable y no guarda un evento demo', async () => {
    enProduccion();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('red')));
    const err = await registrarEventoEnvio('TC-0001', payload()).catch((e) => e);
    expect(err).toBeInstanceOf(SinConexionError);
    expect(esErrorReintentable(err)).toBe(true);
    expect(localStorage.getItem('tracecore_demo_eventos')).toBeNull();
  });

  test('un 422 BR-xx del servidor llega al operador como rechazo, no es reintentable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuesta(422, { error: { codigo: 'BR-08', mensaje: 'fuera de radio' } })));
    const err = await registrarEventoEnvio('TC-0001', payload()).catch((e) => e);
    expect(err.codigo).toBe('BR-08');
    expect(esErrorReintentable(err)).toBe(false);
  });

  test('la sincronización con la API caída (5xx) deja el evento pendiente y no lo marca sincronizado', async () => {
    enProduccion();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuesta(503)));
    encolarEventoOffline('TC-0001', payload());
    const res = await sincronizarColaOffline(enviarEventoApi);
    expect(res.enviados).toBe(0);
    expect(res.cola[0].estadoCola).toBe('pendiente');
    expect(leerColaOffline()[0].estadoCola).toBe('pendiente');
  });

  test('solo una respuesta 2xx del servidor marca sincronizado', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuesta(201, { evento: { id: 'e1' }, avisos: [] })));
    encolarEventoOffline('TC-0001', payload());
    const res = await sincronizarColaOffline(enviarEventoApi);
    expect(res.enviados).toBe(1);
    expect(res.cola[0].estadoCola).toBe('sincronizado');
  });

  test.each([401, 403, 429, 408])('un %i deja el evento pendiente (no se pierde)', async (status) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuesta(status)));
    encolarEventoOffline('TC-0001', payload());
    const res = await sincronizarColaOffline(enviarEventoApi);
    expect(res.rechazados).toBe(0);
    expect(res.cola[0].estadoCola).toBe('pendiente');
    expect(res.requiereLogin).toBe(status === 401 || status === 403);
  });

  test('un 401 detiene el envío: los demás eventos no se intentan con un token vencido', async () => {
    const enviar = vi.fn().mockRejectedValue(new ApiError(401, 'NO_AUTENTICADO', 'vencido'));
    encolarEventoOffline('TC-0001', payload({ registrado_en: '2026-12-08T10:00:00.000Z' }));
    encolarEventoOffline('TC-0002', payload({ registrado_en: '2026-12-08T11:00:00.000Z' }));
    const res = await sincronizarColaOffline(enviar);
    expect(enviar).toHaveBeenCalledTimes(1);
    expect(res.cola.every((i) => i.estadoCola === 'pendiente')).toBe(true);
  });

  test('un 422 BR-xx es rechazo definitivo; un 422 sin regla BR queda pendiente', async () => {
    encolarEventoOffline('TC-0001', payload({ registrado_en: '2026-12-08T10:00:00.000Z' }));
    encolarEventoOffline('TC-0002', payload({ registrado_en: '2026-12-08T11:00:00.000Z' }));
    const enviar = vi.fn().mockRejectedValueOnce(new ApiError(422, 'BR-05', 'x')).mockRejectedValueOnce(new ApiError(422, 'OTRO', 'y'));
    const res = await sincronizarColaOffline(enviar);
    expect(res.cola.map((i) => i.estadoCola)).toEqual(['rechazado', 'pendiente']);
  });

  test('se envía en orden de registrado_en conservándolo', async () => {
    encolarEventoOffline('TC-0002', payload({ registrado_en: '2026-12-08T12:00:00.000Z' }));
    encolarEventoOffline('TC-0001', payload({ registrado_en: '2026-12-08T09:00:00.000Z' }));
    const enviar = vi.fn().mockResolvedValue({});
    await sincronizarColaOffline(enviar);
    expect(enviar.mock.calls.map((c) => [c[0], c[1].registrado_en])).toEqual([
      ['TC-0001', '2026-12-08T09:00:00.000Z'],
      ['TC-0002', '2026-12-08T12:00:00.000Z'],
    ]);
  });

  test('no se sincronizan eventos de otro operador con el token del operador actual', async () => {
    encolarEventoOffline('TC-0001', payload(), 'operador-A');
    encolarEventoOffline('TC-0002', payload(), 'operador-B');
    const enviar = vi.fn().mockResolvedValue({});
    const res = await sincronizarColaOffline(enviar, { operadorId: 'operador-B' });
    expect(enviar).toHaveBeenCalledTimes(1);
    expect(enviar).toHaveBeenCalledWith('TC-0002', expect.anything());
    expect(res.cola.find((i) => i.operador_id === 'operador-A').estadoCola).toBe('pendiente');
  });
});
