import { expect, afterEach, vi } from 'vitest';
import * as matchers from '@testing-library/jest-dom/matchers';
import { cleanup } from '@testing-library/react';

expect.extend(matchers);
afterEach(() => cleanup());

// Chart.js necesita un canvas real (no existe en jsdom): se sustituye por un marcador con la configuración recibida.
vi.mock('../components/graficas/Grafica.jsx', () => ({
  Grafica: ({ config, etiqueta }) => (
    <div role="img" aria-label={etiqueta} data-tipo={config.type} data-etiquetas={JSON.stringify(config.data.labels)} />
  ),
}));
