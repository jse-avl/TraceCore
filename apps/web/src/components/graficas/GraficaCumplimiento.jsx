import { useMemo } from 'react';
import { Grafica } from './Grafica.jsx';
import { prepararCumplimiento } from '../../services/tablero.js';

/** Anillo de entregas a tiempo frente a ETA (AC-28). */
export function GraficaCumplimiento({ pct }) {
  const config = useMemo(() => {
    const c = prepararCumplimiento(pct);
    return {
      type: 'doughnut',
      data: {
        labels: c.hayDatos ? ['A tiempo', 'Con demora'] : ['Sin entregas con ETA'],
        datasets: [{ data: c.hayDatos ? [c.aTiempo, c.conDemora] : [1], backgroundColor: c.hayDatos ? ['#065f46', '#f59e0b'] : ['#d5dfec'], borderWidth: 0 }],
      },
      options: { responsive: true, maintainAspectRatio: false, cutout: '68%', plugins: { legend: { position: 'bottom', labels: { font: { size: 14 }, padding: 16 } }, tooltip: { enabled: c.hayDatos } } },
    };
  }, [pct]);
  return <Grafica config={config} etiqueta="Porcentaje de entregas a tiempo" alto={260} />;
}
