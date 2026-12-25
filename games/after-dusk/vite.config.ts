import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

const APP_VERSION = pkg.version;

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(APP_VERSION) },
  assetsInclude: ['**/*.adk'],
  build: {
    target: 'es2022',
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three';
        },
      },
    },
  },
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
  plugins: [
    VitePWA({
      // the game asks before it changes version, and only on the title screen
      registerType: 'prompt',
      injectRegister: null,
      workbox: {
        cacheId: `after-dusk-${APP_VERSION}`,
        // the house, the models and the surfaces come first; the other places are fetched while you play
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}', 'assets/{house,models,surface}*'],
        globIgnores: ['screens/**'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        runtimeCaching: [
          { urlPattern: /\/assets\/(street|orsi|woods|exchange)[^/]*\.(adk|webp)$/, handler: 'CacheFirst', options: { cacheName: `after-dusk-${APP_VERSION}-places`, matchOptions: { ignoreSearch: true } } },
        ],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
      },
      manifest: {
        id: './',
        name: 'After Dusk — Keep the Line Open',
        short_name: 'After Dusk',
        description: 'A first-person horror story for headphones: stay in the light, breathe, and keep the line open until six.',
        lang: 'en',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        display_override: ['window-controls-overlay', 'standalone', 'fullscreen'],
        orientation: 'any',
        background_color: '#070910',
        theme_color: '#070910',
        categories: ['games', 'entertainment'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        screenshots: [
          { src: 'screens/shot-wide.png', sizes: '1280x720', type: 'image/png', form_factor: 'wide' },
          { src: 'screens/shot-tall.png', sizes: '750x1334', type: 'image/png', form_factor: 'narrow' },
        ],
      },
    }),
  ],
});
