import { useEffect, useRef } from 'react';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

/**
 * Envoltorio mínimo de Chart.js: crea el gráfico una vez y lo actualiza al cambiar la configuración,
 * sin recrear el canvas (evita parpadeos cuando llegan datos en vivo).
 */
export function Grafica({ config, etiqueta, alto = 280 }) {
  const canvas = useRef(null);
  const chart = useRef(null);

  useEffect(() => {
    chart.current = new Chart(canvas.current, config);
    return () => {
      chart.current?.destroy();
      chart.current = null;
    };
  }, []);

  useEffect(() => {
    const c = chart.current;
    if (!c) return;
    c.data = config.data;
    c.options = config.options;
    c.update();
  }, [config]);

  return (
    <div style={{ position: 'relative', height: alto }}>
      <canvas ref={canvas} role="img" aria-label={etiqueta} />
    </div>
  );
}
