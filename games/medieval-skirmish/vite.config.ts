import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

const APP_VERSION = pkg.version;

/**
 * base: './' keeps the built game portable inside the portfolio's /games/<name>/ folder.
 * basicSsl gives us a self-signed HTTPS dev server so Service Workers, fullscreen
 * orientation and PWA installation work on a real phone over LAN.
 */
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
  worker: { format: 'es' },
  server: {
    host: '0.0.0.0',
    port: 5178,
    strictPort: false,
  },
  plugins: [
    basicSsl(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        cacheId: `medieval-skirmish-${APP_VERSION}`,
        globPatterns: ['**/*.{js,css,html,svg,png,webp,ktx2,bin,glb,json,wasm}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: /\/models\/.*\.(glb|bin|webp|ktx2)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'medieval-skirmish-models',
              expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      manifest: {
        id: './',
        name: 'Medieval Skirmish - Offline RTS',
        short_name: 'Skirmish',
        description: 'A mobile-first offline real-time strategy skirmish.',
        start_url: './index.html',
        scope: './',
        display: 'standalone',
        orientation: 'landscape',
        background_color: '#10160f',
        theme_color: '#10160f',
        categories: ['games', 'entertainment'],
        lang: 'en',
        icons: [
          { src: './icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: './icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: './icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
});
