import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ESTADOS } from '@tracecore/shared';
import { LocateFixed, Navigation, Send, WifiOff } from 'lucide-react';
import { AlertBanner } from '../../components/ui/AlertBanner.jsx';
import { Badge, EstadoBadge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Input, Select, Textarea } from '../../components/ui/Input.jsx';
import { encolarEventoOffline } from '../../services/colaOffline.js';
import {
  esErrorReintentable,
  estaSinConexion,
  getForzarOffline,
  obtenerEnvio,
  obtenerRutaConPuntos,
  registrarEventoEnvio,
  setForzarOffline,
  siguienteEstadoSugerido,
  requiereNuevoLogin,
  SinConexionError,
} from '../../services/operadorService.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { explicarRegla } from '../../services/reglasTexto.js';

export function RegistrarEventoPage() {
  const { usuario } = useAuth();
  const [searchParams] = useSearchParams();
  const codigoParam = searchParams.get('codigo') || 'TC-0001';

  const [codigo, setCodigo] = useState(codigoParam);
  const [envio, setEnvio] = useState(null);
  const [estado, setEstado] = useState('EN_ADUANA');
  const [puntoId, setPuntoId] = useState('');
  const [puntosDisponibles, setPuntosDisponibles] = useState([]);
  const [errorPuntos, setErrorPuntos] = useState('');
  const [intentoCarga, setIntentoCarga] = useState(0);
  const [ubicacion, setUbicacion] = useState({ lat: 8.974, lng: -79.615, precision_m: 12 });
  const [notas, setNotas] = useState('');
  const [gpsError, setGpsError] = useState('');
  const [capturandoGps, setCapturandoGps] = useState(false);
  const [offlineSimulado, setOfflineSimulado] = useState(() => getForzarOffline());

  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState(null);

  useEffect(() => {
    let activo = true;
    setErrorPuntos('');
    obtenerEnvio(codigo)
      .then(async (data) => {
        if (!activo) return;
        const ruta = await obtenerRutaConPuntos(data.ruta_id);
        if (!activo) return;
        const completo = { ...data, ruta_nombre: data.ruta_nombre || ruta.nombre, internacional: data.internacional ?? ruta.internacional };
        setEnvio(completo);
        setPuntosDisponibles(ruta.puntos);
        const sug = siguienteEstadoSugerido(completo.estado, completo.internacional);
        if (sug) setEstado(sug);
        if (ruta.puntos.length > 0) {
          setPuntoId(ruta.puntos[0].id);
          setUbicacion({ lat: ruta.puntos[0].lat, lng: ruta.puntos[0].lng, precision_m: 10 });
        }
      })
      .catch((err) => {
        if (!activo) return;
        setEnvio(null);
        setPuntosDisponibles([]);
        setErrorPuntos(err.message || 'No se pudo cargar el envío ni los puntos de control.');
      });
    return () => {
      activo = false;
    };
  }, [codigo, intentoCarga]);

  const puntoSeleccionado = puntosDisponibles.find((p) => p.id === puntoId) || puntosDisponibles[0] || null;
  const bajaPrecision = ubicacion.precision_m != null && Number(ubicacion.precision_m) > 100;

  const capturarGps = () => {
    setGpsError('');
    if (!navigator.geolocation) {
      setGpsError('El dispositivo no expone geolocalización; usa las coordenadas del punto.');
      return;
    }
    setCapturandoGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUbicacion({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          precision_m: Math.round(pos.coords.accuracy || 15),
        });
        setCapturandoGps(false);
      },
      () => {
        setGpsError('No se pudo obtener GPS real. Puedes sincronizar con el punto o simular.');
        setCapturandoGps(false);
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const usarUbicacionPunto = (precision = 10, desfaseLat = 0) => {
    if (!puntoSeleccionado) return;
    setGpsError('');
    setUbicacion({
      lat: Number((puntoSeleccionado.lat + desfaseLat).toFixed(6)),
      lng: Number(puntoSeleccionado.lng.toFixed(6)),
      precision_m: precision,
    });
  };

  const toggleOffline = () => {
    const nuevo = !offlineSimulado;
    setOfflineSimulado(nuevo);
    setForzarOffline(nuevo);
  };

  const handleConfirmar = async (e) => {
    e.preventDefault();
    setResultado(null);
    setEnviando(true);

    const payload = {
      estado,
      punto_control_id: puntoId,
      ubicacion: {
        lat: Number(ubicacion.lat),
        lng: Number(ubicacion.lng),
        precision_m: Number(ubicacion.precision_m),
      },
      registrado_en: new Date().toISOString(),
      ...(notas.trim() ? { notas: notas.trim() } : {}),
    };

    try {
      if (estaSinConexion()) {
        throw new SinConexionError();
      }
      const resp = await registrarEventoEnvio(codigo, payload);
      setResultado({
        tipo: 'exito',
        evento: resp.evento,
        avisos: resp.avisos || [],
        simulado: Boolean(resp.simulado),
      });
    } catch (err) {
      // Red caída, 5xx, 429 o sesión vencida: el evento no se pierde, queda pendiente en la cola (AC-24).
      if (esErrorReintentable(err) || !navigator.onLine) {
        const item = encolarEventoOffline(codigo, payload, usuario?.id ?? null);
        setResultado({
          tipo: 'offline',
          item,
          requiereLogin: requiereNuevoLogin(err),
        });
      } else {
        setResultado({
          tipo: 'rechazo',
          codigoRegla: err.codigo || 'ERROR',
          mensaje: explicarRegla(err.codigo, err.message),
        });
      }
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="tc-stack">
      <div className="tc-page-head">
        <div>
          <h1 className="tc-page-title">Registrar estado</h1>
          <p className="tc-page-subtitle">
            Captura el punto de control y la ubicación GPS del envío
          </p>
        </div>
        <Button variant="secondary" onClick={toggleOffline}>
          <WifiOff size={18} aria-hidden="true" />
          <span>{offlineSimulado ? 'Modo offline activo' : 'Simular sin conexión'}</span>
        </Button>
      </div>

      {offlineSimulado && (
        <AlertBanner tono="warning" title="Trabajando sin conexión">
          Los registros se guardarán en la cola local conservando la hora exacta de captura.
        </AlertBanner>
      )}

      {resultado?.tipo === 'exito' && (
        <Card title="Resultado del registro (UX-O4)">
          <div className="tc-stack">
            {resultado.simulado && (
              <AlertBanner tono="warning" title="Registro simulado (modo demostración)">
                La API no respondió: este evento NO se envió al servidor y no aparecerá en el seguimiento real.
              </AlertBanner>
            )}
            <AlertBanner tono="success" title={resultado.simulado ? 'Evento simulado en este dispositivo' : 'Evento registrado correctamente'}>
              El envío <strong className="tc-mono">{codigo}</strong> pasó a{' '}
              <strong>{resultado.evento.estado}</strong>.
            </AlertBanner>
            <div className="tc-row">
              <Link to="/operador" className="tc-btn tc-btn--primary">
                Escanear siguiente paquete
              </Link>
            </div>
          </div>
        </Card>
      )}

      {resultado?.tipo === 'offline' && (
        <Card title="Guardado en cola local (UX-O4 / AC-24)">
          <div className="tc-stack">
            <AlertBanner tono="info" title="Evento en cola sin conexión">
              Se guardó el registro de <strong className="tc-mono">{resultado.item.codigo}</strong>{' '}
              con marca <span className="tc-mono">{resultado.item.payload.registrado_en}</span>. Se
              enviará automáticamente al recuperar la red.
            </AlertBanner>
            {resultado.requiereLogin && (
              <AlertBanner tono="warning" title="Tu sesión venció">
                Inicia sesión de nuevo para que el evento pendiente se envíe.
              </AlertBanner>
            )}
            <Link to="/operador/cola" className="tc-btn tc-btn--secondary">
              Ver cola sin conexión
            </Link>
          </div>
        </Card>
      )}

      {resultado?.tipo === 'rechazo' && (
        <Card title="Registro rechazado (UX-O4 / AC-23)">
          <div className="tc-stack">
            <AlertBanner
              tono="danger"
              title={
                <span className="tc-row">
                  <Badge tono="danger" className="tc-mono">
                    {resultado.codigoRegla}
                  </Badge>
                  <span>Validación rechazada</span>
                </span>
              }
            >
              {resultado.mensaje}
            </AlertBanner>
          </div>
        </Card>
      )}

      <Card
        title={
          <span className="tc-row">
            <span>Envío:</span>
            <span className="tc-mono">{codigo}</span>
          </span>
        }
        action={envio ? <EstadoBadge estado={envio.estado} /> : null}
      >
        {errorPuntos && (
          <AlertBanner
            tono="danger"
            title="No se pudo cargar el envío ni sus puntos de control"
            action={<Button variant="secondary" onClick={() => setIntentoCarga((n) => n + 1)}>Reintentar</Button>}
          >
            {errorPuntos}
          </AlertBanner>
        )}
        <form onSubmit={handleConfirmar} className="tc-stack">
          <div className="tc-grid-2">
            <Input
              label="Código de envío"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.toUpperCase())}
              required
            />

            <Select label="Estado a registrar" value={estado} onChange={(e) => setEstado(e.target.value)}>
              {ESTADOS.filter((e) => e !== 'CREADO').map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </Select>
          </div>

          <Select
            label="Punto de control"
            value={puntoId}
            onChange={(e) => setPuntoId(e.target.value)}
          >
            {puntosDisponibles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.codigo} — {p.nombre} (radio {p.radio_m} m)
              </option>
            ))}
          </Select>

          <Card compact title="Ubicación GPS (AC-22)">
            <div className="tc-stack">
              <div className="tc-row" style={{ justifyContent: 'space-between' }}>
                <div className="tc-mono" style={{ fontSize: '0.88rem' }}>
                  {ubicacion.lat}, {ubicacion.lng}
                </div>
                <Badge tono={bajaPrecision ? 'warning' : 'success'}>
                  Precisión: {ubicacion.precision_m} m
                </Badge>
              </div>

              {bajaPrecision && (
                <AlertBanner tono="warning" title="Precisión GPS baja (> 100 m)">
                  La precisión actual es de {ubicacion.precision_m} m (máximo recomendado 100 m). El
                  sistema puede rechazar el registro por regla BR-10.
                </AlertBanner>
              )}

              {gpsError && <AlertBanner tono="info">{gpsError}</AlertBanner>}

              <div className="tc-row">
                <Button variant="secondary" onClick={capturarGps} loading={capturandoGps}>
                  <LocateFixed size={18} aria-hidden="true" />
                  <span>Capturar GPS</span>
                </Button>
                <Button variant="ghost" onClick={() => usarUbicacionPunto(10, 0)}>
                  <Navigation size={16} aria-hidden="true" />
                  <span>Coordenada del punto (10 m)</span>
                </Button>
                <Button variant="ghost" onClick={() => usarUbicacionPunto(180, 0)}>
                  Simular GPS 180 m (BR-10)
                </Button>
                <Button variant="ghost" onClick={() => usarUbicacionPunto(10, 0.015)}>
                  Simular 1,6 km lejos (BR-08)
                </Button>
              </div>
            </div>
          </Card>

          <Textarea
            label="Notas (opcional)"
            placeholder="Observaciones en el punto de control"
            maxLength={500}
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
          />

          <Button type="submit" block loading={enviando} disabled={!puntoSeleccionado}>
            <Send size={18} aria-hidden="true" />
            <span>Confirmar registro</span>
          </Button>
        </form>
      </Card>
    </div>
  );
}
