import { useEffect, useState } from 'react';
import { FileDown, FileSpreadsheet } from 'lucide-react';
import { Card } from '../../components/ui/Card.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Input, Select } from '../../components/ui/Input.jsx';
import { AlertBanner } from '../../components/ui/AlertBanner.jsx';
import { EstadoBadge } from '../../components/ui/Badge.jsx';
import { descargarInforme, listarClientes, listarRutas, obtenerInforme } from '../../services/supervisorService.js';

const EXTENSION = { pdf: 'pdf', xlsx: 'xlsx' };

function guardarArchivo(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Informes (UX-S5, AC-38..40): filtros por fecha, ruta y cliente; vista previa y descarga PDF/Excel. */
export function InformesPage() {
  const [filtros, setFiltros] = useState({ desde: '', hasta: '', ruta: '', cliente: '' });
  const [rutas, setRutas] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [informe, setInforme] = useState(null);
  const [error, setError] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [descargando, setDescargando] = useState(null);

  useEffect(() => {
    listarRutas().then((r) => setRutas(r.datos)).catch(() => setRutas([]));
    listarClientes().then((r) => setClientes(r.datos)).catch(() => setClientes([]));
  }, []);

  const filtrosValidos = !filtros.desde || !filtros.hasta || filtros.desde <= filtros.hasta;

  const generar = async (e) => {
    e?.preventDefault();
    if (!filtrosValidos) return;
    setCargando(true);
    setError(null);
    try {
      setInforme((await obtenerInforme(filtros)).datos);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  };

  const descargar = async (formato) => {
    setDescargando(formato);
    setError(null);
    try {
      guardarArchivo(await descargarInforme(filtros, formato), `informe.${EXTENSION[formato]}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setDescargando(null);
    }
  };

  const campo = (nombre) => (e) => setFiltros({ ...filtros, [nombre]: e.target.value });

  return (
    <div className="tc-stack">
      <div className="tc-page-head">
        <div>
          <h1 className="tc-page-title">Informes operativos</h1>
          <p className="tc-page-subtitle">Filtra por fecha, ruta o cliente, revisa la vista previa y descarga en PDF o Excel</p>
        </div>
      </div>

      <Card>
        <form onSubmit={generar} className="tc-filtros tc-filtros--informe" aria-label="Filtros del informe">
          <Input label="Desde" type="date" value={filtros.desde} onChange={campo('desde')} />
          <Input label="Hasta" type="date" value={filtros.hasta} onChange={campo('hasta')} error={filtrosValidos ? undefined : 'La fecha inicial debe ser anterior o igual a la final'} />
          <Select label="Ruta" value={filtros.ruta} onChange={campo('ruta')}>
            <option value="">Todas</option>
            {rutas.map((r) => (
              <option key={r.id} value={r.id}>{r.nombre}</option>
            ))}
          </Select>
          <Select label="Cliente" value={filtros.cliente} onChange={campo('cliente')}>
            <option value="">Todos</option>
            {clientes.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre}</option>
            ))}
          </Select>
          <div className="tc-row tc-filtros__acciones">
            <Button type="submit" variant="primary" loading={cargando} disabled={!filtrosValidos}>Vista previa</Button>
            <Button variant="secondary" disabled={!filtrosValidos || descargando !== null} onClick={() => descargar('pdf')}>
              <FileDown size={18} aria-hidden="true" /> {descargando === 'pdf' ? 'Generando…' : 'PDF'}
            </Button>
            <Button variant="secondary" disabled={!filtrosValidos || descargando !== null} onClick={() => descargar('xlsx')}>
              <FileSpreadsheet size={18} aria-hidden="true" /> {descargando === 'xlsx' ? 'Generando…' : 'Excel'}
            </Button>
          </div>
        </form>
      </Card>

      {error && <AlertBanner tono="danger" title="No se pudo generar el informe">{error}</AlertBanner>}

      {informe && (
        <>
          <div className="tc-stat-grid" aria-label="Resumen del informe">
            <div className="tc-stat"><div className="tc-stat__label">Envíos</div><div className="tc-stat__value">{informe.resumen.total_envios}</div></div>
            <div className="tc-stat"><div className="tc-stat__label">Entregados</div><div className="tc-stat__value">{informe.resumen.entregados}</div></div>
            <div className="tc-stat"><div className="tc-stat__label">Alertas</div><div className="tc-stat__value">{informe.resumen.total_alertas}</div></div>
          </div>
          <div className="tc-table-wrap">
            <table className="tc-table">
              <caption className="tc-sr-only">Envíos incluidos en el informe</caption>
              <thead><tr><th>Código</th><th>Cliente</th><th>Ruta</th><th>Estado</th><th>ETA</th><th>Alertas</th></tr></thead>
              <tbody>
                {informe.envios.map((f) => (
                  <tr key={f.codigo}>
                    <td className="tc-mono">{f.codigo}</td>
                    <td>{f.cliente}</td>
                    <td>{f.ruta}</td>
                    <td><EstadoBadge estado={f.estado} /></td>
                    <td className="tc-tabular">{f.eta ? new Date(f.eta).toLocaleString('es-PA') : '—'}</td>
                    <td className="tc-tabular">{f.alertas}</td>
                  </tr>
                ))}
                {informe.envios.length === 0 && <tr><td colSpan={6}>Sin envíos para los filtros elegidos.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
