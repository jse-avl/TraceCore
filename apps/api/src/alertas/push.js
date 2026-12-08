import { createRequire } from 'node:module';

const FALLOS_TOKEN_INVALIDO = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/invalid-argument',
]);

/**
 * Lee la cuenta de servicio de Firebase: `FCM_SERVICE_ACCOUNT_BASE64` (JSON en base64, cómodo en
 * hostings que no admiten saltos de línea) o `FCM_SERVICE_ACCOUNT_JSON`. Devuelve null si no hay
 * credenciales o si no se pueden interpretar (el push queda desactivado, sin romper la API).
 */
export function leerCredencial(env = process.env, log = console) {
  const base64 = env.FCM_SERVICE_ACCOUNT_BASE64?.trim();
  const json = env.FCM_SERVICE_ACCOUNT_JSON?.trim();
  if (!base64 && !json) return null;
  try {
    return JSON.parse(base64 ? Buffer.from(base64, 'base64').toString('utf8') : json);
  } catch {
    log.warn?.('[push] las credenciales de Firebase no son un JSON válido: push desactivado');
    return null;
  }
}

/**
 * Crea el cliente de mensajería FCM a partir de variables de entorno (plan Spark,
 * sin Cloud Functions). Devuelve null si no hay credenciales válidas: el push queda desactivado.
 */
export function crearMensajeria(env = process.env, log = console) {
  const credencial = leerCredencial(env, log);
  if (!credencial) return null;
  try {
    const require = createRequire(import.meta.url);
    const admin = require('firebase-admin');
    const app = admin.initializeApp(
      { credential: admin.credential.cert(credencial), projectId: env.FCM_PROJECT_ID || credencial.project_id },
      'tracecore',
    );
    return app.messaging();
  } catch (err) {
    log.warn?.(`[push] no se pudo iniciar Firebase (${err.message}): push desactivado`);
    return null;
  }
}

/** Tokens de los dispositivos del cliente del envío y de los supervisores (AC-37). */
export async function tokensDestino(db, clienteId) {
  const { rows } = await db.query(
    `SELECT s.fcm_token
       FROM suscripciones_push s
       JOIN usuarios u ON u.id = s.usuario_id
      WHERE u.activo AND (u.id = $1 OR u.rol = 'supervisor')`,
    [clienteId],
  );
  return rows.map((r) => r.fcm_token);
}

export function componerPush(alerta, { portalUrl }) {
  return {
    notification: {
      title: `Alerta ${alerta.tipo} · ${alerta.envio_codigo}`,
      body: alerta.mensaje,
    },
    data: {
      alertaId: String(alerta.id),
      envio: alerta.envio_codigo,
      regla: alerta.regla,
      url: `${portalUrl.replace(/\/$/, '')}/envios/${encodeURIComponent(alerta.envio_codigo)}`,
    },
  };
}

/**
 * Canal push para el notificador. Elimina los tokens inválidos. Si FCM falla
 * por completo lanza error para que el notificador reintente con retroceso (AC-64).
 */
export function crearCanalPush({ db, mensajeria, portalUrl, log = console }) {
  return {
    nombre: 'push',
    columna: 'notificada_push_en',
    async enviar(alerta) {
      const tokens = await tokensDestino(db, alerta.cliente_id);
      if (tokens.length === 0) return; // nadie suscrito: nada que enviar
      const resp = await mensajeria.sendEachForMulticast({ tokens, ...componerPush(alerta, { portalUrl }) });

      const invalidos = [];
      let transitorios = 0;
      resp.responses.forEach((r, i) => {
        if (r.success) return;
        if (FALLOS_TOKEN_INVALIDO.has(r.error?.code)) invalidos.push(tokens[i]);
        else transitorios += 1;
      });
      if (invalidos.length) {
        await db.query('DELETE FROM suscripciones_push WHERE fcm_token = ANY($1)', [invalidos]);
        log.warn?.(`[push] ${invalidos.length} token(s) inválidos eliminados`);
      }
      if (transitorios > 0 && transitorios === tokens.length - invalidos.length && resp.successCount === 0) {
        throw new Error(`FCM no entregó el push (${transitorios} fallos transitorios)`);
      }
    },
  };
}
