import { createRequire } from 'node:module';

const FALLOS_TOKEN_INVALIDO = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/invalid-argument',
]);

/**
 * Crea el cliente de mensajería FCM a partir de variables de entorno (plan Spark,
 * sin Cloud Functions). Devuelve null si no hay credenciales: el push queda desactivado.
 */
export function crearMensajeria(env = process.env) {
  if (!env.FCM_SERVICE_ACCOUNT_JSON) return null;
  const require = createRequire(import.meta.url);
  const admin = require('firebase-admin');
  const credencial = JSON.parse(env.FCM_SERVICE_ACCOUNT_JSON);
  const app = admin.initializeApp(
    { credential: admin.credential.cert(credencial), projectId: env.FCM_PROJECT_ID || credencial.project_id },
    'tracecore',
  );
  return app.messaging();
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

/** Registra (idempotente) el token FCM de un usuario (AC-36). */
export async function registrarSuscripcion(db, { usuarioId, token, plataforma = 'web' }) {
  await db.query(
    `INSERT INTO suscripciones_push (usuario_id, fcm_token, plataforma)
     VALUES ($1, $2, $3)
     ON CONFLICT (fcm_token) DO UPDATE SET usuario_id = EXCLUDED.usuario_id, plataforma = EXCLUDED.plataforma`,
    [usuarioId, token, plataforma],
  );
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

/** Router Express para POST /auth/push-suscripciones (AC-36). `autenticar` es el middleware JWT. */
export function crearHandlerSuscripcion(db) {
  return async (req, res) => {
    const token = req.body?.token;
    if (typeof token !== 'string' || token.length < 10 || token.length > 4096) {
      return res.status(400).json({ error: { codigo: 'VALIDACION', mensaje: 'token FCM inválido' } });
    }
    await registrarSuscripcion(db, { usuarioId: req.usuario.id, token, plataforma: req.body.plataforma ?? 'web' });
    res.status(201).json({ ok: true });
  };
}
