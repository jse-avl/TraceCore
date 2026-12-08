import { useCallback, useEffect, useState } from 'react';
import { CheckCheck, Eye, BellOff } from 'lucide-react';
import { Card } from '../../components/ui/Card.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Select } from '../../components/ui/Input.jsx';
import { AlertBanner } from '../../components/ui/AlertBanner.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { Badge, SeveridadBadge, TipoAlertaBadge } from '../../components/ui/Badge.jsx';
import { actualizarAlerta, listarAlertas } from '../../services/supervisorService.js';
import { useTiempoRealSupervisor } from '../../services/useTiempoRealSupervisor.js';

const ESTADO_TONO = { abierta: 'danger', reconocida: 'warning', resuelta: 'success' };

/** Bandeja de alertas (UX-S3, AC-29): filtrar, reconocer y resolver. */
export function AlertasPage() {
  const [filtros, setFiltros] = useState({ estado: '', tipo: '' });
  const [alertas, setAlertas] = useState(null);
  const [error, setError] = useState(null);
  const [trabajando, setTrabajando] = useState(null);

  const cargar = useCallback(async () => {
    try {
      setAlertas((await listarAlertas(filtros)).datos);
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }, [filtros]);

  useEffect(() => {
    cargar();
  }, [cargar]);
  useTiempoRealSupervisor(cargar);

  const cambiar = async (alerta, estado) => {
    setTrabajando(alerta.id);
    try {
      await actualizarAlerta(alerta.id, estado);
      await cargar();
    } catch (err) {
      setError(err.message);
    } finally {
      setTrabajando(null);
    }
  };

  return (
    <div className="tc-stack">
      <div className="tc-page-head">
        <div>
          <h1 className="tc-page-title">Bandeja de alertas</h1>
          <p className="tc-page-subtitle">Reconoce o resuelve las alertas; una alerta resuelta deja de contar como abierta</p>
        </div>
      </div>

      <Card compact>
        <div className="tc-filtros">
          <Select label="Estado" value={filtros.estado} onChange={(e) => setFiltros({ ...filtros, estado: e.target.value })}>
            <option value="">Todos</option>
            <option value="abierta">Abiertas</option>
            <option value="reconocida">Reconocidas</option>
            <option value="resuelta">Resueltas</option>
          </Select>
          <Select label="Tipo" value={filtros.tipo} onChange={(e) => setFiltros({ ...filtros, tipo: e.target.value })}>
            <option value="">Todos</option>
            <option value="RETRASO">Retraso</option>
            <option value="DESVIO">Desvío</option>
            <option value="INCONSISTENCIA">Inconsistencia</option>
          </Select>
        </div>
      </Card>

      {error && <AlertBanner tono="danger" title="No se pudo completar la acción">{error}</AlertBanner>}
      {alertas && alertas.length === 0 && <EmptyState icon={<BellOff size={32} aria-hidden="true" />} title="Sin alertas" description="No hay alertas con estos filtros." />}

      <div className="tc-stack">
        {(alertas ?? []).map((a) => (
          <article key={a.id} className="tc-card tc-alerta" aria-label={`Alerta ${a.tipo} del envío ${a.envio_codigo}`}>
            <div className="tc-row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <div className="tc-row" style={{ flexWrap: 'wrap' }}>
                <strong className="tc-mono">{a.envio_codigo}</strong>
                <TipoAlertaBadge tipo={a.tipo} />
                <SeveridadBadge severidad={a.severidad} />
                <Badge tono={ESTADO_TONO[a.estado] ?? 'slate'}>{a.estado}</Badge>
              </div>
              <time className="tc-tabular" style={{ color: 'var(--tc-text-muted)', fontSize: '0.84rem' }} dateTime={a.creada_en}>
                {new Date(a.creada_en).toLocaleString('es-PA')}
              </time>
            </div>
            <p style={{ margin: '10px 0 0' }}>{a.mensaje}</p>
            <p style={{ margin: '4px 0 0', color: 'var(--tc-text-subtle)', fontSize: '0.82rem' }}>Regla {a.regla}</p>
            {a.estado !== 'resuelta' && (
              <div className="tc-row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
                {a.estado === 'abierta' && (
                  <Button variant="secondary" disabled={trabajando === a.id} onClick={() => cambiar(a, 'reconocida')}>
                    <Eye size={18} aria-hidden="true" /> Reconocer
                  </Button>
                )}
                <Button variant="primary" disabled={trabajando === a.id} onClick={() => cambiar(a, 'resuelta')}>
                  <CheckCheck size={18} aria-hidden="true" /> Resolver
                </Button>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
