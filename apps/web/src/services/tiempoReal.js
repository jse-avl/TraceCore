import { io } from 'socket.io-client';

/**
 * Crea la conexión Socket.IO autenticada con el JWT (docs/specs/api.md, sección WebSocket).
 * El mismo origen se usa en desarrollo (proxy de Vite) y en producción.
 */
export function crearSocket(token, { url = import.meta.env.VITE_SOCKET_URL || undefined, factory = io } = {}) {
  return factory(url, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelayMax: 5000,
  });
}
