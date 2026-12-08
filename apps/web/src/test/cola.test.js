import { describe, test, expect, beforeEach, vi } from 'vitest';
import {
  encolarEventoOffline,
  leerColaOffline,
  sincronizarColaOffline,
} from '../services/colaOffline.js';
import { ApiError } from '../services/apiClient.js';
import { SinConexionError } from '../services/operadorService.js';

describe('HU-07 Cola sin conexión del operador (AC-24)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('AC-24: encola evento offline conservando registrado_en original y lo envía al recuperar red', async () => {
    const timestampCaptura = '2026-12-08T10:15:30.000Z';
    const payload = {
      estado: 'EN_TRANSITO',
      punto_control_id: '10000000-0000-0000-0000-000000000005',
      ubicacion: { lat: 9.355, lng: -79.896, precision_m: 10 },
      registrado_en: timestampCaptura,
    };

    encolarEventoOffline('TC-0001', payload);
    const colaInicial = leerColaOffline();
    expect(colaInicial).toHaveLength(1);
    expect(colaInicial[0].estadoCola).toBe('pendiente');
    expect(colaInicial[0].payload.registrado_en).toBe(timestampCaptura);

    // Primer intento sigue sin conexión -> permanece pendiente
    const mockSinRed = vi.fn().mockRejectedValueOnce(new SinConexionError());
    const resOffline = await sincronizarColaOffline(mockSinRed);
    expect(resOffline.enviados).toBe(0);
    expect(resOffline.cola[0].estadoCola).toBe('pendiente');

    // Al recuperar conexión -> se envía conservando registrado_en
    const mockOnline = vi.fn().mockResolvedValueOnce({ evento: { id: 'evt-1' }, avisos: [] });
    const resOnline = await sincronizarColaOffline(mockOnline);
    expect(resOnline.enviados).toBe(1);
    expect(resOnline.cola[0].estadoCola).toBe('sincronizado');
    expect(mockOnline).toHaveBeenCalledWith(
      'TC-0001',
      expect.objectContaining({ registrado_en: timestampCaptura }),
    );
  });

  test('AC-24 / AC-23: si el servidor rechaza con 422 BR-xx al sincronizar, marca estado rechazado', async () => {
    encolarEventoOffline('TC-0001', {
      estado: 'ENTREGADO',
      punto_control_id: '10000000-0000-0000-0000-000000000008',
      ubicacion: { lat: 8.9824, lng: -79.5199, precision_m: 10 },
      registrado_en: '2026-12-07T01:00:00.000Z',
    });

    const mockRechazo = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(422, 'BR-05', 'Superó 24 horas'));
    const res = await sincronizarColaOffline(mockRechazo);

    expect(res.rechazados).toBe(1);
    expect(res.cola[0].estadoCola).toBe('rechazado');
    expect(res.cola[0].errorCodigo).toBe('BR-05');
  });
});
