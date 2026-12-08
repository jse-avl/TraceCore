import { test } from 'node:test';
import assert from 'node:assert/strict';
import jsQR from 'jsqr';
import { PANTALLAS, esCapturaAutomatica, fechaHoy, nombreCaptura, slug } from './entorno.js';
import { crearY4M, planoLuminancia } from './qr-y4m.js';

test('fechaHoy usa AAAA-MM-DD con ceros (AC-46)', () => {
  assert.equal(fechaHoy(new Date(2026, 0, 5)), '2026-01-05');
  assert.equal(fechaHoy(new Date(2026, 11, 8)), '2026-12-08');
});

test('slug quita acentos y símbolos', () => {
  assert.equal(slug('UX-O5 cola sin conexión'), 'ux-o5-cola-sin-conexion');
});

test('nombreCaptura sigue <fecha>-<rol>-<pantalla>.png (AC-46)', () => {
  const n = nombreCaptura({ fecha: '2026-12-08', rol: 'operador', pantalla: 'UX-O2 escanear', dispositivo: 'celular' });
  assert.equal(n, '2026-12-08-operador-ux-o2-escanear-celular.png');
  assert.match(n, /^\d{4}-\d{2}-\d{2}-(operador|cliente|supervisor)-[a-z0-9-]+\.png$/);
});

test('nombreCaptura rechaza rol o dispositivo desconocidos', () => {
  assert.throws(() => nombreCaptura({ fecha: 'x', rol: 'admin', pantalla: 'a', dispositivo: 'celular' }));
  assert.throws(() => nombreCaptura({ fecha: 'x', rol: 'cliente', pantalla: 'a', dispositivo: 'tv' }));
});

test('PANTALLAS cubre las 14 pantallas de ux-ui.md', () => {
  assert.equal(Object.values(PANTALLAS).flat().length, 14);
});

test('el QR del video falso se decodifica con jsQR (AC-21)', () => {
  const lado = 320;
  const y = planoLuminancia('TC-0001', { lado });
  const rgba = new Uint8ClampedArray(lado * lado * 4);
  for (let i = 0; i < y.length; i++) rgba.fill(y[i], i * 4, i * 4 + 3), (rgba[i * 4 + 3] = 255);
  assert.equal(jsQR(rgba, lado, lado)?.data, 'TC-0001');
});

test('crearY4M escribe cabecera y cuadros completos', () => {
  const buf = crearY4M('TC-0001', { lado: 64, cuadros: 3 });
  assert.match(buf.subarray(0, 40).toString(), /^YUV4MPEG2 W64 H64 F10:1/);
  const cuadro = Buffer.byteLength('FRAME\n') + 64 * 64 * 1.5;
  const cabecera = buf.indexOf('\n') + 1;
  assert.equal(buf.length, cabecera + 3 * cuadro);
});

import { entornoSuite } from '../scripts/ejecutar.js';

test('entornoSuite fija la suite y rechaza desconocidas', () => {
  assert.equal(entornoSuite('capturas', {}).E2E_SUITE, 'capturas');
  assert.throws(() => entornoSuite('otra', {}));
});

test('esCapturaAutomatica distingue las capturas generadas de las manuales', () => {
  assert.ok(esCapturaAutomatica('2026-12-08-operador-ux-o2-escanear-celular.png'));
  assert.ok(!esCapturaAutomatica('2026-12-08-19-cliente-detalle.png'));
  assert.ok(!esCapturaAutomatica('2026-12-08-ci-verde.png'));
});
