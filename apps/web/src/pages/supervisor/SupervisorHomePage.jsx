import { useParams } from 'react-router-dom';
import { DetalleEnvio } from '../../components/seguimiento/DetalleEnvio.jsx';
import { DashboardPage } from './DashboardPage.jsx';
import { EnviosPage } from './EnviosPage.jsx';
import { AlertasPage } from './AlertasPage.jsx';
import { InformesPage } from './InformesPage.jsx';

/** Despacha la vista del supervisor según la ruta (UX-S1 a UX-S5). */
export function SupervisorHomePage({ vista = 'dashboard' }) {
  const { codigo } = useParams();
  switch (vista) {
    case 'envios':
      return <EnviosPage />;
    case 'detalle':
      return <DetalleEnvio key={codigo} codigo={codigo} volverA="/supervisor/envios" volverTexto="Envíos" />;
    case 'alertas':
      return <AlertasPage />;
    case 'informes':
      return <InformesPage />;
    default:
      return <DashboardPage />;
  }
}
