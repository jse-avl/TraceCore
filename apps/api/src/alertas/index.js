import pg from 'pg';
import { crearTransporte, crearCanalCorreo } from './correo.js';
import { crearNotificador } from './notificador.js';
import { crearMensajeria, crearCanalPush } from './push.js';

/**
 * Arranca el worker de notificaciones si hay base de datos configurada.
 * Sondea alertas pendientes, por lo que no depende de quién las crea (motor de reglas).
 */
export function iniciarNotificaciones({ env = process.env, canalesExtra = [], db: dbCompartida } = {}) {
  if (!dbCompartida && !env.DATABASE_URL) return () => {};
  const db = dbCompartida ?? new pg.Pool({ connectionString: env.DATABASE_URL, max: 2 });
  const canales = [
    crearCanalCorreo({
      transporte: crearTransporte(env),
      portalUrl: env.PORTAL_URL ?? 'http://localhost:5173',
      remitente: env.SMTP_FROM ?? 'alertas@tracecore.local',
    }),
    ...canalesExtra,
  ];
  const mensajeria = crearMensajeria(env);
  if (mensajeria) {
    canales.push(crearCanalPush({ db, mensajeria, portalUrl: env.PORTAL_URL ?? 'http://localhost:5173' }));
  } else {
    console.warn('[alertas] FCM_SERVICE_ACCOUNT_JSON no definido: push desactivado');
  }
  const detener = crearNotificador({ db, canales }).iniciar();
  return () => {
    detener();
    if (!dbCompartida) db.end();
  };
}
