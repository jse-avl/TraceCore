import { calcularRetroceso, MAX_INTENTOS } from './retroceso.js';

const COLUMNAS_PERMITIDAS = new Set(['notificada_correo_en', 'notificada_push_en']);

// Solo cuentan las columnas de los canales activos: una columna sin canal nunca se marcaría
// y las alertas ya notificadas ocuparían el LIMIT para siempre (RNF-02).
function sqlPendientes(canales) {
  const pendiente = canales.map((c) => `a.${c.columna} IS NULL`).join(' OR ') || 'false';
  return `
  SELECT a.id, a.tipo, a.severidad, a.regla, a.mensaje, a.creada_en,
         a.notificada_correo_en, a.notificada_push_en, a.intentos_notificacion,
         e.codigo AS envio_codigo, e.cliente_id, u.email AS cliente_email
    FROM alertas a
    JOIN envios e ON e.id = a.envio_id
    JOIN usuarios u ON u.id = e.cliente_id
   WHERE a.intentos_notificacion < $1
     AND (${pendiente})
     AND a.id <> ALL($3::uuid[])
   ORDER BY a.creada_en
   LIMIT $2`;
}

/**
 * Notificador de alertas con reintentos. Cada canal ({nombre, columna, enviar})
 * es independiente: el fallo de uno no impide ni repite a los demás (AC-35, AC-64).
 * La alerta ya está guardada antes de notificar, así que nunca se pierde.
 */
export function crearNotificador({
  db,
  canales,
  log = console,
  ahora = () => Date.now(),
  maxIntentos = MAX_INTENTOS,
}) {
  for (const c of canales) {
    if (!COLUMNAS_PERMITIDAS.has(c.columna)) throw new Error(`Columna de canal no permitida: ${c.columna}`);
  }
  const proximoIntento = new Map(); // alerta.id -> ms epoch
  const SQL_PENDIENTES = sqlPendientes(canales);

  async function notificarAlerta(alerta) {
    const pendientes = canales.filter((c) => !alerta[c.columna]);
    let huboFallo = false;
    for (const canal of pendientes) {
      try {
        await canal.enviar(alerta);
        await db.query(`UPDATE alertas SET ${canal.columna} = now() WHERE id = $1`, [alerta.id]);
        alerta[canal.columna] = true;
      } catch (err) {
        huboFallo = true;
        log.error?.(`[alertas] fallo de ${canal.nombre} en alerta ${alerta.id}: ${err.message}`);
      }
    }
    if (huboFallo) {
      const intentos = (alerta.intentos_notificacion ?? 0) + 1;
      await db.query('UPDATE alertas SET intentos_notificacion = $2 WHERE id = $1', [alerta.id, intentos]);
      proximoIntento.set(alerta.id, ahora() + calcularRetroceso(intentos));
      if (intentos >= maxIntentos) log.error?.(`[alertas] alerta ${alerta.id} agotó ${maxIntentos} intentos`);
    } else {
      proximoIntento.delete(alerta.id);
    }
    return !huboFallo;
  }

  /** Procesa alertas con canales pendientes cuyo retroceso ya venció. */
  async function procesarPendientes({ limite = 50 } = {}) {
    // Las alertas en retroceso se excluyen en SQL para que no ocupen el LIMIT.
    const enRetroceso = [];
    for (const [id, t] of proximoIntento) {
      if (t > ahora()) enRetroceso.push(id);
      else proximoIntento.delete(id);
    }
    const { rows } = await db.query(SQL_PENDIENTES, [maxIntentos, limite, enRetroceso]);
    let enviadas = 0;
    for (const alerta of rows) {
      if (await notificarAlerta(alerta)) enviadas += 1;
    }
    return enviadas;
  }

  function iniciar({ intervaloMs = 5_000 } = {}) {
    let corriendo = false;
    const t = setInterval(async () => {
      if (corriendo) return;
      corriendo = true;
      try {
        await procesarPendientes();
      } catch (err) {
        log.error?.(`[alertas] error procesando pendientes: ${err.message}`);
      } finally {
        corriendo = false;
      }
    }, intervaloMs);
    t.unref?.();
    return () => clearInterval(t);
  }

  return { notificarAlerta, procesarPendientes, iniciar };
}
