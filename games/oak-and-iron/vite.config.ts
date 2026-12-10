import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

const APP_VERSION = pkg.version;

export default defineConfig({
  base: process.env.BASE_PATH || '/',
  worker: { format: 'es' },
  build: { target: 'es2020' },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      manifest: {
        name: 'OAK & IRON - RTS medievale',
        short_name: 'OAK & IRON',
        description: 'RTS medievale mobile-first: economia, edifici, eta, combattimento a counter e nebbia di guerra.',
        lang: 'it',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'landscape',
        background_color: '#10130d',
        theme_color: '#10130d',
        categories: ['games', 'strategy'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        cacheId: `oak-and-iron-${APP_VERSION}`,
        globPatterns: ['**/*.{js,css,html,glb,webp,png,svg,woff2,json}'],
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        cleanupOutdatedCaches: true
      }
    })
  ]
});
