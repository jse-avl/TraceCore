import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, AlertTriangle, CheckCircle2, FileBarChart, Radio, WifiOff } from 'lucide-react';
import { Card, StatCard } from '../../components/ui/Card.jsx';
import { AlertBanner } from '../../components/ui/AlertBanner.jsx';
import { GraficaDemoras } from '../../components/graficas/GraficaDemoras.jsx';
import { GraficaCumplimiento } from '../../components/graficas/GraficaCumplimiento.jsx';
import { GraficaEntregasDia } from '../../components/graficas/GraficaEntregasDia.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { obtenerDemoras, obtenerEntregasPorDia, obtenerResumen } from '../../services/supervisorService.js';
import { formatearPorcentaje } from '../../services/tablero.js';
import { useTiempoRealSupervisor } from '../../services/useTiempoRealSupervisor.js';

/** Dashboard del supervisor (UX-S1, AC-28): tarjetas y gráficas Chart.js, refrescado en vivo. */
export function DashboardPage() {
  const [resumen, setResumen] = useState(null);
  const [demoras, setDemoras] = useState([]);
  const [entregas, setEntregas] = useState([]);
  const [demo, setDemo] = useState(false);
  const [error, setError] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const [r, d, e] = await Promise.all([obtenerResumen(), obtenerDemoras(), obtenerEntregasPorDia(14)]);
      setEntregas(e.datos);
      setResumen(r.datos);
      setDemoras(d.datos);
      setDemo(r.demo || d.demo || e.demo);
      setError(null);
    } catch (err) {
      setError(err.message || 'No se pudo cargar el panel');
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const enVivo = useTiempoRealSupervisor(cargar);

  return (
    <div className="tc-stack">
      <div className="tc-page-head">
        <div>
          <h1 className="tc-page-title">Panel de supervisión</h1>
          <p className="tc-page-subtitle">Indicadores de la cadena de suministro en tiempo real</p>
        </div>
        <div className="tc-row">
          <span className={`tc-live ${enVivo ? 'tc-live--on' : ''}`} role="status">
            {enVivo ? <Radio size={14} aria-hidden="true" /> : <WifiOff size={14} aria-hidden="true" />}
            {enVivo ? 'En vivo' : demo ? 'Datos de demostración' : 'Sin conexión en vivo'}
          </span>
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

      {error && (
        <AlertBanner tono="danger" title="No se pudo cargar el panel" action={<Button variant="secondary" onClick={cargar}>Reintentar</Button>}>
          {error}
        </AlertBanner>
      )}
      {demo && <AlertBanner tono="warning" title="Modo demostración">Las cifras mostradas son ficticias.</AlertBanner>}

      <div className="tc-stat-grid">
        <StatCard label="Envíos activos" value={resumen?.envios_activos ?? '—'} hint="Todos los estados salvo entregado" icon={<Package size={18} color="var(--tc-primary)" aria-hidden="true" />} />
        <StatCard label="Entregas a tiempo" value={resumen ? formatearPorcentaje(resumen.entregas_a_tiempo_pct) : '—'} hint="Cumplimiento frente a la ETA planificada" icon={<CheckCircle2 size={18} color="var(--tc-success)" aria-hidden="true" />} />
        <Link to="/supervisor/alertas" className="tc-stat-link" aria-label="Ir a la bandeja de alertas abiertas">
          <StatCard label="Alertas abiertas" value={resumen?.alertas_abiertas ?? '—'} hint="Requieren reconocimiento o resolución" icon={<AlertTriangle size={18} color="var(--tc-warning)" aria-hidden="true" />} />
        </Link>
      </div>

      <div className="tc-dash-grid">
        <Card title="Demora promedio por punto de control">
          {demoras.length ? <GraficaDemoras demoras={demoras} /> : <p style={{ margin: 0, color: 'var(--tc-text-muted)' }}>Aún no hay llegadas registradas.</p>}
          <p className="tc-chart-nota">Las barras rojas superan 60 minutos de demora promedio.</p>
        </Card>
        <Card title="Entregas a tiempo">
          <GraficaCumplimiento pct={resumen?.entregas_a_tiempo_pct ?? null} />
        </Card>
      </div>
      <Card title="Entregas por día (últimos 14 días)">
        {entregas.length ? <GraficaEntregasDia dias={entregas} /> : <p style={{ margin: 0, color: 'var(--tc-text-muted)' }}>Sin entregas en el período.</p>}
      </Card>
    </div>
  );
}
