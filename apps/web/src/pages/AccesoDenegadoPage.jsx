import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { RUTA_INICIO_POR_ROL } from '../config/navegacion.js';
import { AlertBanner } from '../components/ui/AlertBanner.jsx';
import { Card } from '../components/ui/Card.jsx';

export function AccesoDenegadoPage({ rolActual, rolesRequeridos = [] }) {
  const home = RUTA_INICIO_POR_ROL[rolActual] || '/login';

  return (
    <div className="tc-stack">
      <Card>
        <div className="tc-stack">
          <div className="tc-row">
            <ShieldAlert size={28} color="var(--tc-danger)" aria-hidden="true" />
            <div>
              <h1 className="tc-page-title" style={{ fontSize: '1.35rem' }}>
                Acceso restringido (403)
              </h1>
              <p className="tc-page-subtitle">
                Tu rol actual (<strong>{rolActual}</strong>) no tiene permiso para ver esta pantalla.
              </p>
            </div>
          </div>

          <AlertBanner tono="danger" title="Permisos insuficientes">
            Esta sección está habilitada únicamente para: {rolesRequeridos.join(', ')}.
          </AlertBanner>

          <div>
            <Link to={home} className="tc-btn tc-btn--primary">
              Volver a mi panel
            </Link>
          </div>
        </div>
      </Card>
    </div>
  );
}
