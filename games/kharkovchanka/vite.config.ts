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
    port: 5176,
  },
  preview: {
    host: true,
    port: 4176,
  },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      workbox: {
        cacheId: `kharkovchanka-${APP_VERSION}`,
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,glb}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
      manifest: {
        id: './',
        name: 'Kharkovchanka: The Long White Silence',
        short_name: 'Kharkovchanka',
        description:
          'Cozy & thrilling pixel-art Antarctic expedition PWA: pilot the legendary Kharkovchanka snow cruiser to the Pole of Inaccessibility, tend the warm cabin, and uncover the meaning of warmth in a frozen world.',
        lang: 'en',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#070d1a',
        theme_color: '#e85d22',
        categories: ['games', 'adventure'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
