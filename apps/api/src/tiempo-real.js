import { Server } from 'socket.io';
import { verificarToken } from './auth/jwt.js';

/** Salas: `envio:{codigo}` (cliente dueño y supervisor) y `supervision` (supervisores). */
export const salaEnvio = (codigo) => `envio:${codigo}`;
export const SALA_SUPERVISION = 'supervision';

/** Texto de `alerta.creada` para el cliente final: sin la regla ni el mensaje técnico interno. */
const TEXTO_CLIENTE = {
  RETRASO: 'Tu envío presenta un retraso en su recorrido.',
  DESVIO: 'Tu envío se desvió de la ruta prevista; lo estamos revisando.',
  INCONSISTENCIA: 'Detectamos una inconsistencia en el registro de tu envío; lo estamos revisando.',
};
export function alertaParaCliente(a, codigo) {
  return { id: a.id, envio_codigo: codigo, tipo: a.tipo, severidad: a.severidad, estado: a.estado, creada_en: a.creada_en, mensaje: TEXTO_CLIENTE[a.tipo] ?? 'Hay una novedad en tu envío.' };
}

const ERRORES = {
  NO_AUTENTICADO: { codigo: 'NO_AUTENTICADO', mensaje: 'Sesión expirada o usuario inactivo' },
  NO_ENCONTRADO: { codigo: 'NO_ENCONTRADO', mensaje: 'Envío no encontrado' },
  PROHIBIDO: { codigo: 'PROHIBIDO', mensaje: 'Tu rol no tiene permiso para este recurso' },
  CUERPO_INVALIDO: { codigo: 'CUERPO_INVALIDO', mensaje: 'Se esperaba { codigo }' },
};

/**
 * Capa de tiempo real (HU-06). Autentica con `auth: { token }`, administra las salas y reenvía
 * los eventos de dominio del `bus` (publicados por la API tras el COMMIT) a quien corresponde.
 */
export function crearTiempoReal({ httpServer, bus, db, config, ahora = () => new Date() }) {
  const io = new Server(httpServer, { cors: { origin: config.corsOrigins } });

  io.use((socket, next) => {
    const claims = verificarToken(socket.handshake.auth?.token ?? '', config);
    if (!claims) return next(Object.assign(new Error('NO_AUTENTICADO'), { data: { codigo: 'NO_AUTENTICADO' } }));
    socket.data.usuario = { id: claims.sub, rol: claims.rol };
    socket.data.expira = claims.exp * 1000;
    next();
  });

  io.on('connection', (socket) => {
    const { rol, id } = socket.data.usuario;
    if (rol === 'supervisor') socket.join(SALA_SUPERVISION);

    // La sesión termina cuando vence el JWT (al reconectar el middleware lo vuelve a validar).
    const aVencer = setTimeout(() => { socket.emit('sesion.expirada'); socket.disconnect(true); }, Math.min(Math.max(socket.data.expira - Date.now(), 0), 2 ** 31 - 1));
    aVencer.unref();
    socket.on('disconnect', () => clearTimeout(aVencer));

    // Cliente → servidor: suscribir { codigo } (valida permiso sobre el envío, AC-20).
    socket.on('suscribir', async (payload, ack = () => {}) => {
      const codigo = payload?.codigo;
      if (typeof codigo !== 'string' || !codigo) return ack({ ok: false, error: ERRORES.CUERPO_INVALIDO });
      if (rol === 'operador') return ack({ ok: false, error: ERRORES.PROHIBIDO });
      // Revalidación al unirse a una sala: el token no puede haber vencido ni el usuario estar desactivado.
      if (socket.data.expira <= Date.now()) { ack({ ok: false, error: ERRORES.NO_AUTENTICADO }); return socket.disconnect(true); }
      try {
        const { rows: [u] } = await db.query('SELECT activo FROM usuarios WHERE id = $1', [id]);
        if (!u?.activo) { ack({ ok: false, error: ERRORES.NO_AUTENTICADO }); return socket.disconnect(true); }
        const { rows: [envio] } = await db.query('SELECT cliente_id FROM envios WHERE codigo = $1', [codigo]);
        // Un envío ajeno responde igual que uno inexistente, para no revelar su existencia.
        if (!envio || (rol === 'cliente' && envio.cliente_id !== id)) return ack({ ok: false, error: ERRORES.NO_ENCONTRADO });
        await socket.join(salaEnvio(codigo));
        ack({ ok: true, sala: salaEnvio(codigo) });
      } catch (err) {
        console.error(err);
        ack({ ok: false, error: { codigo: 'ERROR_INTERNO', mensaje: 'Error interno' } });
      }
    });

    socket.on('desuscribir', async (payload, ack = () => {}) => {
      if (typeof payload?.codigo === 'string') await socket.leave(salaEnvio(payload.codigo));
      ack({ ok: true });
    });
  });

  // Servidor → cliente. `emitido_en` permite medir RNF-01 (emitido_en − recibido_en).
  const aEnvio = (nombre, codigo, payload) => io.to(salaEnvio(codigo)).to(SALA_SUPERVISION).emit(nombre, { ...payload, emitido_en: ahora().toISOString() });
  bus.on('evento.registrado', ({ envio, evento }) => aEnvio('evento.registrado', envio.codigo, { envio, evento }));
  bus.on('envio.estado_cambiado', (p) => aEnvio('envio.estado_cambiado', p.codigo, p));
  // Supervisión recibe la alerta completa; el cliente del envío, solo un texto apto para clientes.
  bus.on('alerta.creada', ({ codigo, alerta }) => {
    const emitido_en = ahora().toISOString();
    io.to(SALA_SUPERVISION).emit('alerta.creada', { alerta, emitido_en });
    io.to(salaEnvio(codigo)).except(SALA_SUPERVISION).emit('alerta.creada', { alerta: alertaParaCliente(alerta, codigo), emitido_en });
  });
  bus.on('alerta.actualizada', ({ alerta }) => io.to(SALA_SUPERVISION).emit('alerta.actualizada', { alerta, emitido_en: ahora().toISOString() }));

  return io;
}
