import { useMemo } from 'react';
import { Grafica } from './Grafica.jsx';
import { prepararDemoras } from '../../services/tablero.js';

const COLOR_NORMAL = '#0b5fff';
const COLOR_ALTO = '#dc2626';

/** Barras horizontales de demora promedio (min) por punto de control (AC-28). */
export function GraficaDemoras({ demoras, umbralMin = 60 }) {
  const config = useMemo(() => {
    const d = prepararDemoras(demoras, umbralMin);
    return {
      type: 'bar',
      data: {
        labels: d.etiquetas,
        datasets: [{ label: 'Demora promedio (min)', data: d.valores, backgroundColor: d.sobreUmbral.map((s) => (s ? COLOR_ALTO : COLOR_NORMAL)), borderRadius: 6, maxBarThickness: 36 }],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { afterLabel: (ctx) => `Llegadas: ${d.llegadas[ctx.dataIndex]}` } },
        },
        scales: {
          x: { beginAtZero: true, title: { display: true, text: 'Minutos', font: { size: 14 } }, ticks: { font: { size: 13 } } },
          y: { ticks: { font: { size: 13 } } },
        },
      },
    };
  }, [demoras, umbralMin]);
  return <Grafica config={config} etiqueta="Demora promedio por punto de control en minutos" alto={Math.max(240, demoras.length * 56 + 60)} />;
}
