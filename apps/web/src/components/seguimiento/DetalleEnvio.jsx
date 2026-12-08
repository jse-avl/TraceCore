import { Link } from 'react-router-dom';
import { ArrowLeft, Clock, Radio, WifiOff } from 'lucide-react';
import { AlertBanner } from '../ui/AlertBanner.jsx';
import { Button } from '../ui/Button.jsx';
import { Card } from '../ui/Card.jsx';
import { EstadoBadge } from '../ui/Badge.jsx';
import { MapaEnvio } from './MapaEnvio.jsx';
import { LineaTiempo } from './LineaTiempo.jsx';
import { useSeguimientoEnvio } from '../../services/useSeguimientoEnvio.js';

/** Detalle de envío con mapa y línea de tiempo en vivo (UX-C3 y UX-S4). */
export function DetalleEnvio({ codigo, volverA, volverTexto }) {
  const { cargando, error, aviso, geojson, lineaTiempo, conectado, demo, reintentar } = useSeguimientoEnvio(codigo);
  const envio = geojson?.properties?.envio;

  return (
    <div className="tc-stack">
      <div className="tc-page-head">
        <div>
          <Link to={volverA} className="tc-back-link">
            <ArrowLeft size={16} aria-hidden="true" /> {volverTexto}
          </Link>
          <h1 className="tc-page-title">
            Envío <span className="tc-mono">{codigo}</span>
          </h1>
          {envio?.eta && (
            <p className="tc-page-subtitle">
              <Clock size={14} aria-hidden="true" style={{ verticalAlign: '-2px' }} /> ETA:{' '}
              {new Date(envio.eta).toLocaleString('es-PA')}
            </p>
          )}
        </div>
        <div className="tc-row">
          {envio && <EstadoBadge estado={envio.estado} />}
          <span className={`tc-live ${conectado ? 'tc-live--on' : ''}`} role="status">
            {conectado ? <Radio size={14} aria-hidden="true" /> : <WifiOff size={14} aria-hidden="true" />}
            {conectado ? 'En vivo' : demo ? 'Datos de demostración' : 'Sin conexión en vivo'}
          </span>
        </div>
      </div>

      {error && (
        <AlertBanner tono="danger" title="No se pudo cargar el envío" action={<Button variant="secondary" onClick={reintentar}>Reintentar</Button>}>
          {error}
        </AlertBanner>
      )}
      {aviso && <AlertBanner tono="warning" title="Seguimiento en vivo no disponible">{aviso}</AlertBanner>}
      {demo && <AlertBanner tono="warning" title="Modo demostración">Los datos mostrados son ficticios.</AlertBanner>}
      {cargando && !error && <p role="status">Cargando seguimiento…</p>}

      {geojson && (
        <div className="tc-detalle-grid">
          <Card title="Recorrido" className="tc-detalle-grid__mapa">
            <MapaEnvio geojson={geojson} />
          </Card>
          <Card title="Línea de tiempo" className="tc-detalle-grid__tiempo">
            <LineaTiempo entradas={lineaTiempo} />
          </Card>
        </div>
      )}
    </div>
  );
}
