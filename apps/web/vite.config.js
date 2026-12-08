import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'TraceCore',
        short_name: 'TraceCore',
        description: 'Trazabilidad de mercancías en tiempo real',
        theme_color: '#0b5fff',
        background_color: '#ffffff',
        display: 'standalone',
        lang: 'es',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
    }),
  ],
  server: { port: 5173, host: true },
  test: { environment: 'node', coverage: { provider: 'v8', reporter: ['text', 'lcov'] } },
});
