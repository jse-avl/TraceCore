import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * `__DEMO_BUILD__` es una constante de compilación: false en `vite build` de producción salvo VITE_MODO_DEMO=true.
 * Así Vite elimina el código muerto y los `import()` dinámicos de `data/mockData.js` y de las credenciales demo
 * no entran al bundle de producción.
 */
export default defineConfig(({ mode }) => ({
  define: {
    __DEMO_BUILD__: JSON.stringify(mode !== 'production' || loadEnv(mode, process.cwd(), '').VITE_MODO_DEMO === 'true'),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'TraceCore',
        short_name: 'TraceCore',
        description: 'Trazabilidad de mercancías en tiempo real',
        theme_color: '#0b5fff',
        background_color: '#f4f7fb',
        display: 'standalone',
        lang: 'es',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
    }),
  ],
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': 'http://localhost:3000',
      '/socket.io': {
        target: 'http://localhost:3000',
        ws: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.jsx',
    coverage: { provider: 'v8', reporter: ['text', 'lcov'] },
  },
}));
