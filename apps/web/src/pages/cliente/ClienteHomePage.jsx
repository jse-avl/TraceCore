import { Link } from 'react-router-dom';
import { MapPin, Bell, Clock } from 'lucide-react';
import { Card } from '../../components/ui/Card.jsx';
import { EstadoBadge } from '../../components/ui/Badge.jsx';
import { useDemo } from '../../config/modoDemo.js';

export function ClienteHomePage({ vista = 'envios' }) {
  const demo = useDemo();
  return (
    <div className="tc-stack">
      <div className="tc-page-head">
        <div>
          <h1 className="tc-page-title">
            {vista === 'avisos' ? 'Preferencias de avisos' : 'Mis envíos'}
          </h1>
          <p className="tc-page-subtitle">
            Seguimiento visual en mapa y línea de tiempo en tiempo real
          </p>
        </div>
        <Link to="/cliente/avisos" className="tc-btn tc-btn--secondary">
          <Bell size={18} aria-hidden="true" />
          <span>Preferencias de avisos</span>
        </Link>
      </div>

      <div className="tc-grid-2">
        {(demo?.ENVIOS_DEMO ?? []).map((envio) => (
          <Card
            key={envio.id}
            title={<span className="tc-mono">{envio.codigo}</span>}
            action={<EstadoBadge estado={envio.estado} />}
          >
            <div className="tc-stack">
              <div className="tc-row" style={{ color: 'var(--tc-text-muted)', fontSize: '0.9rem' }}>
                <MapPin size={16} aria-hidden="true" />
                <span>{envio.ruta_nombre}</span>
              </div>
              <div className="tc-row" style={{ color: 'var(--tc-text-subtle)', fontSize: '0.84rem' }}>
                <Clock size={16} aria-hidden="true" />
                <span>ETA: {new Date(envio.eta).toLocaleString('es-PA')}</span>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
