/**
 * Persistencia de alertas del motor de reglas (AC-47, BR-16): tipo, severidad y regla BR-xx.
 * Los rechazos se guardan con `evento_id` nulo; los avisos con el evento aceptado.
 */
export async function insertarAlerta(c, { envioId, envioCodigo, eventoId = null, hallazgo }) {
  const { rows: [a] } = await c.query(
    `INSERT INTO alertas (envio_id, evento_id, tipo, severidad, regla, mensaje)
     VALUES ($1,$2,$3,$4,$5,$6)
     RETURNING id, envio_id, evento_id, tipo, severidad, regla, mensaje, estado, creada_en`,
    [envioId, eventoId, hallazgo.tipo, hallazgo.severidad, hallazgo.regla, hallazgo.mensaje],
  );
  return { ...a, envio_codigo: envioCodigo };
}
