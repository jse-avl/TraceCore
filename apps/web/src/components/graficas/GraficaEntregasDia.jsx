import { useMemo } from 'react';
import { Grafica } from './Grafica.jsx';

/** Barras apiladas de entregas por día: a tiempo vs tarde (UX-S1). */
export function GraficaEntregasDia({ dias }) {
  const config = useMemo(
    () => ({
      type: 'bar',
      data: {
        labels: dias.map((d) => d.fecha.slice(5)),
        datasets: [
          { label: 'A tiempo', data: dias.map((d) => d.a_tiempo), backgroundColor: '#065f46', borderRadius: 4 },
          { label: 'Tarde', data: dias.map((d) => d.tarde), backgroundColor: '#f59e0b', borderRadius: 4 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { font: { size: 14 } } } },
        scales: { x: { stacked: true, ticks: { font: { size: 12 } } }, y: { stacked: true, beginAtZero: true, ticks: { precision: 0, font: { size: 13 } } } },
      },
    }),
    [dias],
  );
  return <Grafica config={config} etiqueta="Entregas por día, a tiempo y tarde" alto={260} />;
}
