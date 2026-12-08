import pg from 'pg';
import { crearTransporte, crearCanalCorreo } from './correo.js';
import { crearNotificador } from './notificador.js';
import { crearMensajeria, crearCanalPush } from './push.js';

/** En producción el correo exige `SMTP_HOST`; en desarrollo se usa Mailpit en localhost. */
export function smtpConfigurado(env = process.env) {
  return env.NODE_ENV !== 'production' || Boolean(env.SMTP_HOST?.trim());
}

/**
 * Arranca el worker de notificaciones si hay base de datos configurada.
 * Sondea alertas pendientes, por lo que no depende de quién las crea (motor de reglas).
 */
export function iniciarNotificaciones({ env = process.env, canalesExtra = [], db: dbCompartida } = {}) {
  if (!dbCompartida && !env.DATABASE_URL) return () => {};
  const db = dbCompartida ?? new pg.Pool({ connectionString: env.DATABASE_URL, max: 2 });
  const canales = [...canalesExtra];
  if (smtpConfigurado(env)) {
    canales.unshift(
      crearCanalCorreo({
        transporte: crearTransporte(env),
        portalUrl: env.PORTAL_URL ?? 'http://localhost:5173',
        remitente: env.SMTP_FROM ?? 'alertas@tracecore.local',
      }),
    );
  } else {
    console.warn('[alertas] SMTP_HOST no definido en producción: los correos quedan pendientes');
  }
  const mensajeria = crearMensajeria(env);
  if (mensajeria) {
    canales.push(crearCanalPush({ db, mensajeria, portalUrl: env.PORTAL_URL ?? 'http://localhost:5173' }));
  } else {
    console.warn('[alertas] sin credenciales de Firebase (FCM_SERVICE_ACCOUNT_BASE64): push desactivado');
  }
  const detener = crearNotificador({ db, canales }).iniciar();
  return () => {
    detener();
    if (!dbCompartida) db.end();
  };
}
