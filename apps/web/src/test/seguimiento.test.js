import { describe, test, expect } from 'vitest';
import {
  aplicarEventoAGeoJSON,
  construirLineaTiempo,
  fusionarEventos,
  nombresPuntos,
  separarCapas,
  ultimoRecibidoEn,
} from '../services/seguimiento.js';
import { construirRastreoDemo as construir } from '../services/rastreoService.js';
import * as demoData from '../data/mockData.js';

const construirRastreoDemo = (codigo) => construir(codigo, demoData);

const ev = (id, hora, extra = {}) => ({ id, estado: 'EN_TRANSITO', punto_control_id: 'p1', ubicacion: { lat: 9, lng: -79 }, registrado_en: hora, ...extra });

describe('Seguimiento de envío (AC-25, AC-26, AC-27, AC-63)', () => {
  test('AC-63: fusionar descarta duplicados por id y ordena cronológicamente', () => {
    const r = fusionarEventos([ev('b', '2026-01-02T00:00:00Z'), ev('a', '2026-01-01T00:00:00Z')], [ev('b', '2026-01-02T00:00:00Z'), ev('c', '2026-01-03T00:00:00Z')]);
    expect(r.map((e) => e.id)).toEqual(['a', 'b', 'c']);
  });

  test('AC-63: ultimoRecibidoEn devuelve el recibido_en más reciente', () => {
    expect(ultimoRecibidoEn([])).toBeNull();
    expect(ultimoRecibidoEn([ev('a', 'x', { recibido_en: '2026-01-01T10:00:00Z' }), ev('b', 'x', { recibido_en: '2026-01-01T12:00:00Z' })])).toBe('2026-01-01T12:00:00Z');
  });

  test('AC-26: la línea de tiempo trae estado, punto y hora, y marca el último como actual', () => {
    const lt = construirLineaTiempo([ev('b', '2026-01-02T00:00:00Z', { punto_control: { nombre: 'Aduana' } }), ev('a', '2026-01-01T00:00:00Z')], { p1: 'Puerto' });
    expect(lt.map((e) => [e.punto, e.actual])).toEqual([['Puerto', false], ['Aduana', true]]);
    expect(lt[0].hora).toBe('2026-01-01T00:00:00Z');
  });

  test('AC-25: el GeoJSON demo tiene ruta, puntos, eventos y posición actual', () => {
    const capas = separarCapas(construirRastreoDemo('TC-0001'));
    expect(capas.ruta).not.toBeNull();
    expect(capas.puntos).toHaveLength(4);
    expect(capas.eventos).toHaveLength(2);
    expect(capas.posicion.properties.estado).toBe('EN_TRANSITO');
    expect(construirRastreoDemo('NOPE')).toBeNull();
  });

  test('AC-27: aplicar un evento mueve la posición, marca el punto visitado y es idempotente', () => {
    const base = construirRastreoDemo('TC-0001');
    const destino = base.features.find((f) => f.properties.tipo === 'punto_control' && !f.properties.visitado);
    const nuevo = ev('nuevo', '2026-12-09T00:00:00Z', { estado: 'EN_DISTRIBUCION', punto_control_id: destino.properties.id, ubicacion: { lat: 8.97, lng: -79.6 } });
    const g = aplicarEventoAGeoJSON(base, nuevo);
    const capas = separarCapas(g);
    expect(capas.eventos).toHaveLength(3);
    expect(capas.posicion.geometry.coordinates).toEqual([-79.6, 8.97]);
    expect(capas.posicion.properties.estado).toBe('EN_DISTRIBUCION');
    expect(g.properties.envio.estado).toBe('EN_DISTRIBUCION');
    expect(capas.puntos.find((p) => p.properties.id === destino.properties.id).properties.visitado).toBe(true);
    expect(aplicarEventoAGeoJSON(g, nuevo)).toBe(g);
    expect(nombresPuntos(g)[destino.properties.id]).toBe(destino.properties.nombre);
  });
});
