import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Trash2, Wifi, WifiOff } from 'lucide-react';
import { AlertBanner } from '../../components/ui/AlertBanner.jsx';
import { Badge, EstadoBadge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import {
  eliminarEventoCola,
  leerColaOffline,
  limpiarSincronizadosCola,
  sincronizarColaOffline,
} from '../../services/colaOffline.js';
import {
  estaSinConexion,
  getForzarOffline,
  enviarEventoApi,
  setForzarOffline,
} from '../../services/operadorService.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { explicarRegla } from '../../services/reglasTexto.js';

const BADGE_COLA = {
  pendiente: { tono: 'warning', texto: 'Pendiente' },
  sincronizado: { tono: 'success', texto: 'Sincronizado' },
  rechazado: { tono: 'danger', texto: 'Rechazado' },
};

export function ColaOfflinePage() {
  const { usuario } = useAuth();
  const [cola, setCola] = useState(() => leerColaOffline());
  const [offlineSimulado, setOfflineSimulado] = useState(() => getForzarOffline());
  const [sincronizando, setSincronizando] = useState(false);
  const [resumen, setResumen] = useState('');

  const ejecutarSincronizacion = useCallback(async () => {
    if (estaSinConexion()) {
      setResumen('Sin conexión todavía: los eventos permanecen en cola local.');
      return;
    }
    setSincronizando(true);
    try {
      // Estricta: solo cuenta como enviado lo que el servidor aceptó con 2xx.
      const res = await sincronizarColaOffline(enviarEventoApi, { operadorId: usuario?.id ?? null });
      setCola(res.cola);
      const pendientes = res.cola.filter((i) => i.estadoCola === 'pendiente').length;
      setResumen(
        res.requiereLogin
          ? 'Tu sesión venció: inicia sesión de nuevo para enviar los eventos pendientes.'
          : `Sincronización finalizada: ${res.enviados} enviados, ${res.rechazados} rechazados, ${pendientes} pendientes.`,
      );
    } finally {
      setSincronizando(false);
    }
  }, [usuario?.id]);

  useEffect(() => {
    const onOnline = () => {
      if (!getForzarOffline()) {
        ejecutarSincronizacion();
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [ejecutarSincronizacion]);

  const toggleRed = async () => {
    const nuevo = !offlineSimulado;
    setOfflineSimulado(nuevo);
    setForzarOffline(nuevo);
    if (!nuevo) {
      await ejecutarSincronizacion();
    }
  };

  const pendientes = cola.filter((i) => i.estadoCola === 'pendiente').length;
  const sinRed = estaSinConexion();

  return (
    <div className="tc-stack">
      <div className="tc-page-head">
        <div>
          <h1 className="tc-page-title">Cola sin conexión (UX-O5)</h1>
          <p className="tc-page-subtitle">
            Eventos capturados sin red con marca de tiempo original preservada (AC-24)
          </p>
        </div>
        <div className="tc-row">
          <Button variant="secondary" onClick={toggleRed}>
            {sinRed ? <Wifi size={18} aria-hidden="true" /> : <WifiOff size={18} aria-hidden="true" />}
            <span>{sinRed ? 'Restaurar conexión' : 'Simular sin conexión'}</span>
          </Button>
          <Button onClick={ejecutarSincronizacion} loading={sincronizando} disabled={pendientes === 0}>
            <RefreshCw size={18} aria-hidden="true" />
            <span>Sincronizar ahora ({pendientes})</span>
          </Button>
        </div>
      </div>

      {resumen && <AlertBanner tono="info">{resumen}</AlertBanner>}

      {cola.length === 0 ? (
        <EmptyState
          icon={<Wifi size={36} aria-hidden="true" />}
          title="No hay eventos en cola"
          description="Cuando registres un evento sin conexión aparecerá aquí y se enviará automáticamente al recuperar la red."
        />
      ) : (
        <div className="tc-stack">
          <div className="tc-row" style={{ justifyContent: 'flex-end' }}>
            <Button
              variant="ghost"
              onClick={() => setCola(limpiarSincronizadosCola())}
            >
              Limpiar sincronizados
            </Button>
          </div>

          {cola.map((item) => {
            const cfg = BADGE_COLA[item.estadoCola] || BADGE_COLA.pendiente;
            return (
              <Card
                key={item.id}
                compact
                title={
                  <span className="tc-row">
                    <span className="tc-mono">{item.codigo}</span>
                    <EstadoBadge estado={item.payload.estado} />
                  </span>
                }
                action={<Badge tono={cfg.tono}>{cfg.texto}</Badge>}
              >
                <div className="tc-stack">
                  <div className="tc-mono" style={{ fontSize: '0.82rem', color: 'var(--tc-text-muted)' }}>
                    Capturado: {item.payload.registrado_en}
                  </div>
                  {item.errorCodigo && (
                    <AlertBanner tono="danger" title={item.errorCodigo}>
                      {explicarRegla(item.errorCodigo, item.errorMensaje)}
                    </AlertBanner>
                  )}
                  <div className="tc-row" style={{ justifyContent: 'flex-end' }}>
                    <Button
                      variant="ghost"
                      onClick={() => setCola(eliminarEventoCola(item.id))}
                      aria-label={`Eliminar ${item.codigo}`}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                      <span>Descartar</span>
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
