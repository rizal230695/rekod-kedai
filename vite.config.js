import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// base: './' supaya aplikasi boleh dihos dalam subfolder (contohnya GitHub Pages).
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon-192.png', 'icons/icon-512.png'],
      manifest: {
        name: 'Rekod Kedai',
        short_name: 'Rekod Kedai',
        description: 'Rekod jualan, belanja, stok dan hutang. Percuma untuk peniaga kecil.',
        lang: 'ms',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#F5F6F3',
        theme_color: '#0F766E',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        // Panggilan ke Google tidak dicache: data sentiasa terus dari Drive peniaga.
        navigateFallbackDenylist: [/^\/__/]
      }
    })
  ],
  test: {
    environment: 'node'
  }
});
