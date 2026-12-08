import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Printer, QrCode, X } from 'lucide-react';
import { Card } from '../../components/ui/Card.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Input, Select } from '../../components/ui/Input.jsx';
import { AlertBanner } from '../../components/ui/AlertBanner.jsx';
import { EstadoBadge } from '../../components/ui/Badge.jsx';
import { CodigoQR } from '../../components/seguimiento/CodigoQR.jsx';
import { crearEnvio, listarEnvios, listarRutas } from '../../services/supervisorService.js';
import { USUARIOS_DEMO } from '../../data/mockData.js';

const ESTADOS = ['CREADO', 'RECOLECTADO', 'EN_TRANSITO', 'EN_ADUANA', 'EN_DISTRIBUCION', 'ENTREGADO'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CLIENTE_DEMO = USUARIOS_DEMO.find((u) => u.rol === 'cliente')?.id ?? '';

/** Envíos del supervisor (UX-S2, AC-30): tabla filtrable, crear envío y QR imprimible. */
export function EnviosPage() {
  const [estado, setEstado] = useState('');
  const [envios, setEnvios] = useState(null);
  const [rutas, setRutas] = useState([]);
  const [error, setError] = useState(null);
  const [formAbierto, setFormAbierto] = useState(false);
  const [form, setForm] = useState({ cliente_id: CLIENTE_DEMO, ruta_id: '', eta: '' });
  const [creando, setCreando] = useState(false);
  const [qr, setQr] = useState(null);

  const cargar = useCallback(async () => {
    try {
      setEnvios((await listarEnvios({ estado })).datos);
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }, [estado]);

  useEffect(() => {
    cargar();
  }, [cargar]);
  useEffect(() => {
    listarRutas().then((r) => setRutas(r.datos)).catch(() => setRutas([]));
  }, []);

  const clienteValido = UUID.test(form.cliente_id.trim());
  const puedeCrear = clienteValido && form.ruta_id && !creando;

  const crear = async (e) => {
    e.preventDefault();
    if (!puedeCrear) return;
    setCreando(true);
    setError(null);
    try {
      const { datos } = await crearEnvio({ ...form, cliente_id: form.cliente_id.trim() });
      setQr(datos);
      setFormAbierto(false);
      await cargar();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreando(false);
    }
  };

  return (
    <div className="tc-stack">
      <div className="tc-page-head">
        <div>
          <h1 className="tc-page-title">Gestión de envíos</h1>
          <p className="tc-page-subtitle">Crea envíos, imprime su código QR y consulta su recorrido</p>
        </div>
        <Button variant="primary" onClick={() => setFormAbierto((v) => !v)} aria-expanded={formAbierto}>
          <Plus size={18} aria-hidden="true" /> Nuevo envío
        </Button>
      </div>

      {error && <AlertBanner tono="danger" title="No se pudo completar la acción">{error}</AlertBanner>}

      {formAbierto && (
        <Card title="Crear envío">
          <form onSubmit={crear} className="tc-filtros tc-filtros--informe" aria-label="Crear envío">
            <Select label="Ruta" required value={form.ruta_id} onChange={(e) => setForm({ ...form, ruta_id: e.target.value })}>
              <option value="">Selecciona una ruta</option>
              {rutas.map((r) => (
                <option key={r.id} value={r.id}>{r.nombre}</option>
              ))}
            </Select>
            <Input
              label="Cliente (ID)"
              required
              value={form.cliente_id}
              onChange={(e) => setForm({ ...form, cliente_id: e.target.value })}
              error={form.cliente_id && !clienteValido ? 'Debe ser un UUID válido' : undefined}
              hint="La API aún no expone un listado de clientes"
            />
            <Input label="ETA (opcional)" type="datetime-local" value={form.eta} onChange={(e) => setForm({ ...form, eta: e.target.value })} />
            <div className="tc-row tc-filtros__acciones">
              <Button type="submit" variant="primary" loading={creando} disabled={!puedeCrear}>Crear y generar QR</Button>
            </div>
          </form>
        </Card>
      )}

      {qr && (
        <section className="tc-card tc-qr-panel" aria-label={`QR del envío ${qr.codigo}`}>
          <div className="tc-qr-panel__etiqueta">
            <CodigoQR codigo={qr.codigo} />
            <strong className="tc-mono tc-qr-panel__codigo">{qr.codigo}</strong>
          </div>
          <div className="tc-stack tc-no-print">
            <p style={{ margin: 0 }}>Envío <strong className="tc-mono">{qr.codigo}</strong> creado. Imprime la etiqueta y pégala en la mercancía.</p>
            <div className="tc-row">
              <Button variant="primary" onClick={() => window.print()}>
                <Printer size={18} aria-hidden="true" /> Imprimir QR
              </Button>
              <Button variant="ghost" onClick={() => setQr(null)}>
                <X size={18} aria-hidden="true" /> Cerrar
              </Button>
            </div>
          </div>
        </section>
      )}

      <div className="tc-no-print tc-stack">
        <Card compact>
          <div className="tc-filtros">
            <Select label="Estado" value={estado} onChange={(e) => setEstado(e.target.value)}>
              <option value="">Todos</option>
              {ESTADOS.map((s) => (
                <option key={s} value={s}>{s.replace('_', ' ').toLowerCase()}</option>
              ))}
            </Select>
          </div>
        </Card>
        <div className="tc-table-wrap">
          <table className="tc-table">
            <caption className="tc-sr-only">Envíos registrados</caption>
            <thead><tr><th>Código</th><th>Ruta</th><th>Estado</th><th>ETA</th><th>Acciones</th></tr></thead>
            <tbody>
              {(envios ?? []).map((e) => (
                <tr key={e.id}>
                  <td className="tc-mono"><Link to={`/supervisor/envios/${e.codigo}`}>{e.codigo}</Link></td>
                  <td>{e.ruta_nombre ?? rutas.find((r) => r.id === e.ruta_id)?.nombre ?? '—'}</td>
                  <td><EstadoBadge estado={e.estado} /></td>
                  <td className="tc-tabular">{e.eta ? new Date(e.eta).toLocaleString('es-PA') : '—'}</td>
                  <td>
                    <Button variant="ghost" onClick={() => setQr(e)} aria-label={`Ver QR de ${e.codigo}`}>
                      <QrCode size={18} aria-hidden="true" /> QR
                    </Button>
                  </td>
                </tr>
              ))}
              {envios && envios.length === 0 && <tr><td colSpan={5}>No hay envíos con este filtro.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
