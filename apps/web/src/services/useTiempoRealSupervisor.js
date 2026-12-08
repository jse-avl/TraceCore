import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { crearSocket } from './tiempoReal.js';

export const EVENTOS_SUPERVISION = ['evento.registrado', 'envio.estado_cambiado', 'alerta.creada', 'alerta.actualizada'];

/**
 * El supervisor entra solo a la sala `supervision` al conectar (docs/specs/api.md).
 * Llama a `alCambiar(nombre, mensaje)` por cada evento para que la pantalla refresque sus datos.
 */
export function useTiempoRealSupervisor(alCambiar, { crear = crearSocket } = {}) {
  const { token, modoDemo } = useAuth();
  const [conectado, setConectado] = useState(false);
  const callback = useRef(alCambiar);
  callback.current = alCambiar;

  useEffect(() => {
    if (modoDemo || !token) return undefined;
    const socket = crear(token);
    socket.on('connect', () => setConectado(true));
    socket.on('disconnect', () => setConectado(false));
    for (const nombre of EVENTOS_SUPERVISION) socket.on(nombre, (msg) => callback.current?.(nombre, msg));
    return () => socket.disconnect();
  }, [token, modoDemo, crear]);

  return conectado;
}
