import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, PackageCheck } from 'lucide-react';
import { EscanerQR } from '../../components/operador/EscanerQR.jsx';
import { AlertBanner } from '../../components/ui/AlertBanner.jsx';
import { EstadoBadge } from '../../components/ui/Badge.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { obtenerEnvio, siguienteEstadoSugerido } from '../../services/operadorService.js';

export function EscanearPage() {
  const [envio, setEnvio] = useState(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  const handleCodigo = async (codigo) => {
    setError('');
    setCargando(true);
    try {
      const data = await obtenerEnvio(codigo);
      setEnvio(data);
    } catch (err) {
      setEnvio(null);
      setError(err.message || 'No se pudo consultar el envío.');
    } finally {
      setCargando(false);
    }
  };

  const sugerido = envio ? siguienteEstadoSugerido(envio.estado, envio.internacional) : null;

  return (
    <div className="tc-stack">
      <div className="tc-page-head">
        <div>
          <h1 className="tc-page-title">Escanear envío</h1>
          <p className="tc-page-subtitle">
            Escanea el QR o ingresa el código para ver el siguiente estado sugerido
          </p>
        </div>
      </div>

      <Card title="Lector QR (UX-O2)">
        <EscanerQR onCodigoDetectado={handleCodigo} />
      </Card>

      {cargando && <p style={{ margin: 0 }}>Buscando envío…</p>}

      {error && (
        <AlertBanner tono="danger" title="Envío no encontrado">
          {error}
        </AlertBanner>
      )}

      {envio && (
        <Card
          title={
            <span className="tc-row">
              <PackageCheck size={20} color="var(--tc-primary)" aria-hidden="true" />
              <span className="tc-mono">{envio.codigo}</span>
            </span>
          }
          action={<EstadoBadge estado={envio.estado} />}
        >
          <div className="tc-stack">
            <div className="tc-row" style={{ color: 'var(--tc-text-muted)' }}>
              <MapPin size={16} aria-hidden="true" />
              <span>{envio.ruta_nombre}</span>
            </div>

            {sugerido ? (
              <div className="tc-stack">
                <div className="tc-row">
                  <span style={{ fontSize: '0.9rem' }}>Siguiente estado sugerido:</span>
                  <EstadoBadge estado={sugerido} />
                </div>
                <Link
                  to={`/operador/registrar?codigo=${encodeURIComponent(envio.codigo)}`}
                  className="tc-btn tc-btn--primary tc-btn--block"
                >
                  <span>Registrar {sugerido}</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <AlertBanner tono="info" title="Envío cerrado">
                Este envío ya se encuentra en estado Entregado y no admite más eventos.
              </AlertBanner>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
