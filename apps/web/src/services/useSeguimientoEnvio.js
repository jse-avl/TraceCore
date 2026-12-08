import { useCallback, useEffect, useState, useMemo, useReducer, useRef } from 'react';
import { EVENTO_SESION_EXPIRADA } from './apiClient.js';
import { useAuth } from '../context/AuthContext.jsx';
import { obtenerHistorial, obtenerRastreo } from './rastreoService.js';
import {
  aplicarEventoAGeoJSON,
  construirLineaTiempo,
  fusionarEventos,
  nombresPuntos,
  ultimoRecibidoEn,
} from './seguimiento.js';
import { crearSocket } from './tiempoReal.js';

const inicial = { cargando: true, error: null, aviso: null, geojson: null, eventos: [], conectado: false, demo: false, actualizadoEn: null };

function reducer(estado, accion) {
  switch (accion.tipo) {
    case 'cargado':
      return { ...estado, cargando: false, error: null, geojson: accion.geojson, eventos: fusionarEventos([], accion.eventos), demo: accion.demo };
    case 'error':
      return { ...estado, cargando: false, error: accion.mensaje };
    case 'evento':
      return {
        ...estado,
        eventos: fusionarEventos(estado.eventos, [accion.evento]),
        geojson: aplicarEventoAGeoJSON(estado.geojson, accion.evento),
        actualizadoEn: accion.en,
      };
    case 'recuperados':
      return {
        ...estado,
        eventos: fusionarEventos(estado.eventos, accion.eventos),
        geojson: accion.eventos.reduce(aplicarEventoAGeoJSON, estado.geojson),
      };
    case 'estado':
      return {
        ...estado,
        geojson: estado.geojson
          ? { ...estado.geojson, properties: { ...estado.geojson.properties, envio: { ...estado.geojson.properties?.envio, estado: accion.estado, eta: accion.eta ?? estado.geojson.properties?.envio?.eta } } }
          : estado.geojson,
      };
    case 'reiniciar':
      return inicial;
    case 'aviso':
      return { ...estado, aviso: accion.mensaje };
    case 'conexion':
      return { ...estado, conectado: accion.conectado };
    default:
      return estado;
  }
}

/**
 * Carga el rastreo de un envío y lo mantiene al día por Socket.IO (AC-27).
 * Al reconectar vuelve a suscribirse y recupera lo perdido con `historial?desde=` (AC-63).
 */
export function useSeguimientoEnvio(codigo, { crear = crearSocket } = {}) {
  const { token, modoDemo } = useAuth();
  const [estado, dispatch] = useReducer(reducer, inicial);
  const [intento, setIntento] = useState(0);
  const reintentar = useCallback(() => {
    dispatch({ tipo: 'reiniciar' });
    setIntento((n) => n + 1);
  }, []);
  const eventosRef = useRef([]);
  eventosRef.current = estado.eventos;

  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const [r, h] = await Promise.all([obtenerRastreo(codigo), obtenerHistorial(codigo)]);
        if (activo) dispatch({ tipo: 'cargado', geojson: r.datos, eventos: h.datos, demo: r.demo });
      } catch (err) {
        if (activo) dispatch({ tipo: 'error', mensaje: err.message || 'No se pudo cargar el envío' });
      }
    })();
    return () => {
      activo = false;
    };
  }, [codigo, intento]);

  useEffect(() => {
    if (modoDemo || !token) return undefined;
    const socket = crear(token);
    let activo = true;

    const alConectar = async () => {
      dispatch({ tipo: 'conexion', conectado: true });
      // Con el aislamiento del servidor (AC-20) la suscripción puede rechazarse: se avisa al usuario.
      socket.emit('suscribir', { codigo }, (ack) => {
        if (activo && ack && ack.ok === false) {
          dispatch({ tipo: 'aviso', mensaje: ack.error?.mensaje || 'No se pudo activar el seguimiento en vivo de este envío.' });
        }
      });
      const desde = ultimoRecibidoEn(eventosRef.current);
      if (!desde) return;
      try {
        const { datos } = await obtenerHistorial(codigo, desde);
        if (activo && datos.length) dispatch({ tipo: 'recuperados', eventos: datos });
      } catch {
        // El siguiente evento en vivo o la próxima reconexión recuperan lo pendiente.
      }
    };
    socket.on('connect', alConectar);
    // Token vencido en el socket: se cierra la sesión (el AuthContext escucha este evento).
    socket.on('connect_error', (err) => {
      if (err?.message === 'NO_AUTENTICADO' || err?.data?.codigo === 'NO_AUTENTICADO') {
        window.dispatchEvent(new CustomEvent(EVENTO_SESION_EXPIRADA));
      }
    });
    socket.on('disconnect', () => dispatch({ tipo: 'conexion', conectado: false }));
    socket.on('evento.registrado', (msg) => {
      if (msg?.envio?.codigo === codigo && msg.evento) dispatch({ tipo: 'evento', evento: msg.evento, en: new Date().toISOString() });
    });
    socket.on('envio.estado_cambiado', (msg) => {
      if (msg?.codigo === codigo) dispatch({ tipo: 'estado', estado: msg.estado, eta: msg.eta });
    });

    return () => {
      activo = false;
      socket.emit('desuscribir', { codigo });
      socket.disconnect();
    };
  }, [codigo, token, modoDemo, crear]);

  const lineaTiempo = useMemo(() => construirLineaTiempo(estado.eventos, nombresPuntos(estado.geojson)), [estado.eventos, estado.geojson]);
  return { ...estado, lineaTiempo, reintentar };
}
