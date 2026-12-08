import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esCorreoDeAlerta, esperarCorreoDeAlerta, textoDelCorreo } from './mailpit.js';

const criterios = { tipo: 'INCONSISTENCIA', codigo: 'TC-0001', para: 'cliente@tracecore.test' };
const msg = (Subject, To = 'cliente@tracecore.test') => ({ ID: 'm1', Subject, To: [{ Address: To }] });

test('esCorreoDeAlerta exige tipo, envío y destinatario (AC-34)', () => {
  assert.ok(esCorreoDeAlerta(msg('[TraceCore] Alerta INCONSISTENCIA en el envío TC-0001'), criterios));
  assert.ok(!esCorreoDeAlerta(msg('[TraceCore] Alerta RETRASO en el envío TC-0001'), criterios));
  assert.ok(!esCorreoDeAlerta(msg('[TraceCore] Alerta INCONSISTENCIA en el envío TC-0002'), criterios));
  assert.ok(!esCorreoDeAlerta(msg('[TraceCore] Alerta INCONSISTENCIA en el envío TC-0001', 'otro@x.test'), criterios));
  assert.ok(!esCorreoDeAlerta({}, criterios));
});

test('esperarCorreoDeAlerta reintenta hasta que llega el correo', async () => {
  let llamadas = 0;
  const peticion = async () => ({
    ok: true,
    json: async () => ({ messages: ++llamadas < 3 ? [] : [msg('[TraceCore] Alerta INCONSISTENCIA en el envío TC-0001')] }),
  });
  const m = await esperarCorreoDeAlerta(criterios, { urlBase: 'x', intervaloMs: 1, peticion });
  assert.equal(m.ID, 'm1');
  assert.equal(llamadas, 3);
});

test('esperarCorreoDeAlerta devuelve null al vencer el plazo', async () => {
  const peticion = async () => ({ ok: true, json: async () => ({ messages: [] }) });
  assert.equal(await esperarCorreoDeAlerta(criterios, { urlBase: 'x', timeoutMs: 5, intervaloMs: 1, peticion }), null);
});

test('textoDelCorreo lee el cuerpo del mensaje', async () => {
  const peticion = async () => ({ json: async () => ({ Text: 'Regla: BR-08' }) });
  assert.equal(await textoDelCorreo('m1', { urlBase: 'x', peticion }), 'Regla: BR-08');
});
