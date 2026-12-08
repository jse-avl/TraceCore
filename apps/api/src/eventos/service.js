import { conTransaccion } from '../db.js';
import { ApiError } from '../errors.js';
import { evaluarEvento } from '../reglas/motor.js';
import { insertarAlerta } from '../alertas/repositorio.js';
import { EVENTO_COLUMNAS, aEvento } from './mapeo.js';

/**
 * ÚNICA vía de escritura en `eventos` (RNF-03, AC-61): toda inserción pasa por `evaluarEvento`.
 * Devuelve `{ estado: 'creado'|'duplicado', evento, avisos }` o `{ estado: 'rechazado', rechazo, alerta }`.
 * Las notificaciones al bus se emiten después del COMMIT.
 */
export async function registrarEvento(db, { codigo, usuario, cuerpo, ahora = new Date(), bus, umbrales }) {
  const evento = {
    estado: cuerpo.estado,
    punto_control_id: cuerpo.punto_control_id,
    ubicacion: cuerpo.ubicacion,
    registrado_en: cuerpo.registrado_en ? new Date(cuerpo.registrado_en) : ahora,
    notas: cuerpo.notas ?? null,
  };

  const resultado = await conTransaccion(db, async (c) => {
    // `lock` serializa los eventos concurrentes del mismo envío (la evaluación ve el estado final).
    const r = await evaluarEvento(c, { codigo, evento, ahora, umbrales, lock: true });
    if (!r) throw new ApiError(404, 'NO_ENCONTRADO', 'Envío no encontrado');
    const envioCtx = r.ctx.envio;
    const envioId = envioCtx.id;

    if (r.resultado === 'duplicado') {
      const { rows: [dup] } = await c.query(`SELECT ${EVENTO_COLUMNAS} FROM eventos e WHERE e.id = $1`, [r.existente.id]);
      return { estado: 'duplicado', evento: aEvento(dup), avisos: [] };
    }

    if (r.resultado === 'rechazado') {
      // BR-16: el rechazo queda registrado con la regla. BR-15 no genera alerta de negocio.
      const alerta = r.rechazo.tipo ? await insertarAlerta(c, { envioId, envioCodigo: codigo, hallazgo: r.rechazo }) : null;
      return { estado: 'rechazado', rechazo: r.rechazo, alerta, codigo: envioCtx.codigo };
    }

    const { rows: [guardado] } = await c.query(
      `INSERT INTO eventos AS e (envio_id, punto_control_id, operador_id, estado, ubicacion, precision_m, registrado_en, recibido_en, notas)
       VALUES ($1,$2,$3,$4,ST_SetSRID(ST_MakePoint($5,$6),4326),$7,$8,$9,$10) RETURNING ${EVENTO_COLUMNAS}`,
      [envioId, evento.punto_control_id, usuario.id, evento.estado, evento.ubicacion.lng, evento.ubicacion.lat,
        evento.ubicacion.precision_m ?? null, evento.registrado_en, ahora, evento.notas],
    );
    const { rows: [envio] } = await c.query('UPDATE envios SET estado = $2 WHERE id = $1 RETURNING codigo, estado, eta', [envioId, evento.estado]);
    const alertas = [];
    for (const hallazgo of r.avisos) alertas.push(await insertarAlerta(c, { envioId, envioCodigo: codigo, eventoId: guardado.id, hallazgo }));
    return { estado: 'creado', evento: aEvento(guardado), avisos: alertas, envio, estadoAnterior: envioCtx.estado };
  });

  // Después del COMMIT: avisar al resto del sistema (Socket.IO, alertas por correo/push).
  if (resultado.estado === 'creado') {
    bus?.emit('evento.registrado', { envio: resultado.envio, evento: resultado.evento });
    if (resultado.estadoAnterior !== resultado.envio.estado) bus?.emit('envio.estado_cambiado', { codigo: resultado.envio.codigo, estado: resultado.envio.estado, eta: resultado.envio.eta });
    for (const alerta of resultado.avisos) bus?.emit('alerta.creada', { codigo, alerta });
  } else if (resultado.estado === 'rechazado' && resultado.alerta) {
    bus?.emit('alerta.creada', { codigo, alerta: resultado.alerta });
  }
  return resultado;
}
