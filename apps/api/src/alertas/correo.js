import nodemailer from 'nodemailer';

/** Crea el transporte SMTP a partir de variables de entorno (Mailpit en local). */
export function crearTransporte(env = process.env) {
  const secure = env.SMTP_SECURE === 'true';
  const auth = env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS ?? '' } : undefined;
  return nodemailer.createTransport({
    host: env.SMTP_HOST ?? 'localhost',
    port: Number(env.SMTP_PORT ?? 1025),
    secure,
    auth,
    connectionTimeout: 5_000,
    greetingTimeout: 5_000,
    socketTimeout: 10_000,
  });
}

const escapar = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Arma el mensaje con tipo, regla y enlace al portal (AC-34). */
export function componerCorreo(alerta, { portalUrl, remitente }) {
  const enlace = `${portalUrl.replace(/\/$/, '')}/envios/${encodeURIComponent(alerta.envio_codigo)}`;
  const asunto = `[TraceCore] Alerta ${alerta.tipo} en el envío ${alerta.envio_codigo}`;
  const texto = [
    `Se generó una alerta de tipo ${alerta.tipo} (severidad ${alerta.severidad}).`,
    `Envío: ${alerta.envio_codigo}`,
    `Regla: ${alerta.regla}`,
    `Detalle: ${alerta.mensaje}`,
    `Ver en el portal: ${enlace}`,
  ].join('\n');
  const html =
    `<h2>Alerta ${escapar(alerta.tipo)} · ${escapar(alerta.envio_codigo)}</h2>` +
    `<p>${escapar(alerta.mensaje)}</p>` +
    `<ul><li>Severidad: ${escapar(alerta.severidad)}</li><li>Regla: ${escapar(alerta.regla)}</li></ul>` +
    `<p><a href="${escapar(enlace)}">Ver el envío en el portal</a></p>`;
  return { from: remitente, subject: asunto, text: texto, html };
}

/** Canal de correo para el notificador: envía al cliente dueño del envío. */
export function crearCanalCorreo({ transporte, portalUrl, remitente }) {
  return {
    nombre: 'correo',
    columna: 'notificada_correo_en',
    async enviar(alerta) {
      if (!alerta.cliente_email) throw new Error('El cliente del envío no tiene correo');
      await transporte.sendMail({
        ...componerCorreo(alerta, { portalUrl, remitente }),
        to: alerta.cliente_email,
      });
    },
  };
}
