import { Link } from 'react-router-dom';
import { QrCode, ClipboardCheck, WifiOff } from 'lucide-react';
import { Card } from '../../components/ui/Card.jsx';
import { EstadoBadge } from '../../components/ui/Badge.jsx';
import { useDemo } from '../../config/modoDemo.js';

export function OperadorHomePage({ vista = 'escanear' }) {
  const demo = useDemo();
  const titulos = {
    escanear: 'Escanear código QR',
    registrar: 'Registrar estado con GPS',
    cola: 'Cola sin conexión',
  };

  return (
    <div className="tc-stack">
      <div className="tc-page-head">
        <div>
          <h1 className="tc-page-title">{titulos[vista] || 'PWA del operador'}</h1>
          <p className="tc-page-subtitle">
            Operación móvil en punto de control · QR + GPS + respaldo sin conexión
          </p>
        </div>
      </div>

      <Card title="Acciones de campo (UX-O2 a UX-O5)">
        <div className="tc-grid-2">
          <div className="tc-stack">
            <p style={{ margin: 0, color: 'var(--tc-text-muted)' }}>
              Escanea la etiqueta del paquete o ingresa el código del envío para registrar su paso por el punto de control.
            </p>
            <div className="tc-row">
              <Link to="/operador" className="tc-btn tc-btn--primary">
                <QrCode size={18} aria-hidden="true" />
                <span>Escanear QR</span>
              </Link>
              <Link to="/operador/registrar" className="tc-btn tc-btn--secondary">
                <ClipboardCheck size={18} aria-hidden="true" />
                <span>Registro manual</span>
              </Link>
              <Link to="/operador/cola" className="tc-btn tc-btn--secondary">
                <WifiOff size={18} aria-hidden="true" />
                <span>Cola offline</span>
              </Link>
            </div>
          </div>

          <div className="tc-stack">
            <strong style={{ fontSize: '0.9rem' }}>Envíos recientes disponibles</strong>
            {(demo?.ENVIOS_DEMO ?? []).slice(0, 2).map((envio) => (
              <div
                key={envio.id}
                className="tc-row"
                style={{
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  border: '1px solid var(--tc-border)',
                  borderRadius: 'var(--tc-radius-sm)',
                }}
              >
                <div>
                  <div className="tc-mono" style={{ fontWeight: 700 }}>
                    {envio.codigo}
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--tc-text-muted)' }}>
                    {envio.ruta_nombre}
                  </div>
                </div>
                <EstadoBadge estado={envio.estado} />
              </div>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}
