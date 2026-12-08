import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MapPin, Bell, Clock, PackageSearch } from 'lucide-react';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { AlertBanner } from '../../components/ui/AlertBanner.jsx';
import { EstadoBadge } from '../../components/ui/Badge.jsx';
import { DetalleEnvio } from '../../components/seguimiento/DetalleEnvio.jsx';
import { listarEnvios } from '../../services/rastreoService.js';

function ListaEnvios() {
  const [envios, setEnvios] = useState(null);
  const [error, setError] = useState(null);
  const [intento, setIntento] = useState(0);
  const [demo, setDemo] = useState(false);

  useEffect(() => {
    let activo = true;
    listarEnvios()
      .then(({ datos, demo: d }) => { if (activo) { setEnvios(datos); setDemo(d); setError(null); } })
      .catch((err) => activo && setError(err.message));
    return () => {
      activo = false;
    };
  }, [intento]);

  return (
    <div className="tc-stack">
      <div className="tc-page-head">
        <div>
          <h1 className="tc-page-title">Mis envíos</h1>
          <p className="tc-page-subtitle">Seguimiento visual en mapa y línea de tiempo en tiempo real</p>
        </div>
        <Link to="/cliente/avisos" className="tc-btn tc-btn--secondary">
          <Bell size={18} aria-hidden="true" />
          <span>Preferencias de avisos</span>
        </Link>
      </div>

      {error && (
        <AlertBanner tono="danger" title="No se pudieron cargar tus envíos" action={<Button variant="secondary" onClick={() => { setError(null); setIntento((n) => n + 1); }}>Reintentar</Button>}>
          {error}
        </AlertBanner>
      )}
      {demo && <AlertBanner tono="warning" title="Modo demostración">Los envíos mostrados son ficticios.</AlertBanner>}
      {envios && envios.length === 0 && (
        <EmptyState icon={<PackageSearch size={32} aria-hidden="true" />} title="Aún no tienes envíos" description="Cuando se registre un envío a tu nombre aparecerá aquí." />
      )}
      <div className="tc-grid-2">
        {(envios ?? []).map((envio) => (
          <Link key={envio.id} to={`/cliente/envios/${envio.codigo}`} className="tc-card tc-envio-card" aria-label={`Ver envío ${envio.codigo}`}>
            <div className="tc-row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
              <strong className="tc-mono">{envio.codigo}</strong>
              <EstadoBadge estado={envio.estado} />
            </div>
            <div className="tc-stack">
              {envio.ruta_nombre && (
                <div className="tc-row" style={{ color: 'var(--tc-text-muted)', fontSize: '0.9rem' }}>
                  <MapPin size={16} aria-hidden="true" />
                  <span>{envio.ruta_nombre}</span>
                </div>
              )}
              {envio.eta && (
                <div className="tc-row" style={{ color: 'var(--tc-text-subtle)', fontSize: '0.84rem' }}>
                  <Clock size={16} aria-hidden="true" />
                  <span>ETA: {new Date(envio.eta).toLocaleString('es-PA')}</span>
                </div>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function Avisos() {
  return (
    <div className="tc-stack">
      <div className="tc-page-head">
        <div>
          <h1 className="tc-page-title">Preferencias de avisos</h1>
          <p className="tc-page-subtitle">Correo y notificaciones push</p>
        </div>
      </div>
      <Card title="Avisos">
        <p style={{ margin: 0, color: 'var(--tc-text-muted)' }}>Las preferencias de avisos se habilitan junto con las alertas por correo y push (HU-12 y HU-13).</p>
      </Card>
    </div>
  );
}

export function ClienteHomePage({ vista = 'envios' }) {
  const { codigo } = useParams();
  if (vista === 'detalle') {
    return <DetalleEnvio key={codigo} codigo={codigo} volverA="/cliente" volverTexto="Mis envíos" />;
  }
  return vista === 'avisos' ? <Avisos /> : <ListaEnvios />;
}
