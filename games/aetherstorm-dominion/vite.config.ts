import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

const APP_VERSION = pkg.version;

export default defineConfig({
  base: './',
  build: {
    outDir: 'site',
    emptyOutDir: true,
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
      registerType: 'autoUpdate',
      injectRegister: null,
      workbox: {
        cacheId: `aetherstorm-dominion-${APP_VERSION}`,
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        runtimeCaching: [
          {
            urlPattern: /models\/.*\.glb$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: `aetherstorm-models-${APP_VERSION}`,
              expiration: {
                maxEntries: 64,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
            },
          },
        ],
      },
      manifest: {
        id: './',
        name: 'Aetherstorm: Dominion',
        short_name: 'Aetherstorm',
        description:
          'Squad-based 3D tactical RTS PWA with cover, morale suppression, Blender-animated Sync-Kills, Air Superiority, Army Painter, and Planetary Conquest.',
        lang: 'en',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        display_override: ['window-controls-overlay', 'standalone', 'fullscreen'],
        orientation: 'any',
        background_color: '#090c14',
        theme_color: '#d97706',
        categories: ['games', 'strategy'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Quick Skirmish', short_name: 'Skirmish', url: './?mode=skirmish' },
          { name: 'Daily Challenge', short_name: 'Daily', url: './?mode=daily' },
          { name: 'Planetary Conquest', short_name: 'Campaign', url: './?mode=campaign' },
        ],
      },
    }),
  ],
});
