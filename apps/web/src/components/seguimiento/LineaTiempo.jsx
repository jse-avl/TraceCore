import { EstadoBadge } from '../ui/Badge.jsx';

const formatoHora = (iso) =>
  new Date(iso).toLocaleString('es-PA', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Línea de tiempo vertical: estado, punto de control y hora de cada evento (AC-26). */
export function LineaTiempo({ entradas }) {
  if (!entradas.length) {
    return <p className="tc-timeline__vacia">Aún no hay eventos registrados para este envío.</p>;
  }
  return (
    <ol className="tc-timeline" aria-label="Línea de tiempo del envío" aria-live="polite">
      {[...entradas].reverse().map((e) => (
        <li key={e.id} className={`tc-timeline__item ${e.actual ? 'tc-timeline__item--actual' : ''}`}>
          <span className="tc-timeline__marca" aria-hidden="true" />
          <div className="tc-timeline__cuerpo">
            <div className="tc-row" style={{ justifyContent: 'space-between' }}>
              <EstadoBadge estado={e.estado} />
              <time className="tc-timeline__hora tc-tabular" dateTime={e.hora}>{formatoHora(e.hora)}</time>
            </div>
            <div className="tc-timeline__punto">{e.punto}</div>
            {e.notas && <div className="tc-timeline__notas">{e.notas}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}
