import { Link } from 'react-router-dom';
import { Package, AlertTriangle, CheckCircle2, FileBarChart } from 'lucide-react';
import { Card, StatCard } from '../../components/ui/Card.jsx';
import { useDemo } from '../../config/modoDemo.js';

export function SupervisorHomePage({ vista = 'dashboard' }) {
  const demo = useDemo();
  const titulos = {
    dashboard: 'Panel de supervisión',
    envios: 'Gestión de envíos',
    alertas: 'Bandeja de alertas',
    informes: 'Informes operativos',
  };

  const activos = (demo?.ENVIOS_DEMO ?? []).filter((e) => e.estado !== 'ENTREGADO').length;
  const abiertas = (demo?.ALERTAS_DEMO ?? []).filter((a) => a.estado === 'abierta').length;

  return (
    <div className="tc-stack">
      <div className="tc-page-head">
        <div>
          <h1 className="tc-page-title">{titulos[vista] || 'Panel de supervisión'}</h1>
          <p className="tc-page-subtitle">
            Indicadores de cadena de suministro, alertas y exportación de reportes
          </p>
        </div>
        <div className="tc-row">
          <Link to="/supervisor/envios" className="tc-btn tc-btn--primary">
            <Package size={18} aria-hidden="true" />
            <span>Ver envíos</span>
          </Link>
          <Link to="/supervisor/informes" className="tc-btn tc-btn--secondary">
            <FileBarChart size={18} aria-hidden="true" />
            <span>Informes</span>
          </Link>
        </div>
      </div>

      <div className="tc-stat-grid">
        <StatCard
          label="Envíos activos"
          value={activos}
          hint="En tránsito o pendientes de recolección"
          icon={<Package size={18} color="var(--tc-primary)" aria-hidden="true" />}
        />
        <StatCard
          label="Entregas a tiempo"
          value="92%"
          hint="Cumplimiento frente a ETA planificada"
          icon={<CheckCircle2 size={18} color="var(--tc-success)" aria-hidden="true" />}
        />
        <StatCard
          label="Alertas abiertas"
          value={abiertas}
          hint="Requieren reconocimiento o resolución"
          icon={<AlertTriangle size={18} color="var(--tc-warning)" aria-hidden="true" />}
        />
      </div>

      <Card title="Módulos del supervisor (UX-S1 a UX-S5)">
        <p style={{ margin: 0, color: 'var(--tc-text-muted)' }}>
          Sistema visual y navegación por rol listos. Las gráficas Chart.js, gestión de envíos/QR y bandeja de alertas se integran en la issue #11.
        </p>
      </Card>
    </div>
  );
}
