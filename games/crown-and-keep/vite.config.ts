import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { VitePWA } from 'vite-plugin-pwa';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pkg from './package.json' with { type: 'json' };

const APP_VERSION = pkg.version;

// Generate a trusted local cert with mkcert (see README) and place it in certs/.
// If absent, --mode https falls back to the self-signed basic-ssl certificate.
const manualCertPath = resolve('certs/dev-cert.pem');
const manualKeyPath = resolve('certs/dev-key.pem');
const manualHttps =
  existsSync(manualCertPath) && existsSync(manualKeyPath)
    ? { cert: readFileSync(manualCertPath), key: readFileSync(manualKeyPath) }
    : null;

export default defineConfig(({ mode }) => ({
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
    port: 5180,
    ...(mode === 'https' && manualHttps ? { https: manualHttps } : {}),
  },
  preview: {
    host: true,
    port: 4443,
    ...(mode === 'https' && manualHttps ? { https: manualHttps } : {}),
  },
  worker: {
    format: 'es',
  },
  plugins: [
    ...(mode === 'https' && !manualHttps ? [basicSsl()] : []),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      includeAssets: [
        'icons/favicon.svg',
        'icons/apple-touch-icon.png',
        'models/**/*.glb',
        'models/*.png',
        'draco/*',
      ],
      workbox: {
        cacheId: `crown-and-keep-${APP_VERSION}`,
        globPatterns: [
          '**/*.{js,css,html,svg,png,ico,webmanifest,json,glb,woff2}',
          'draco/**/*.{js,wasm}',
        ],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /models\/.*\.glb$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: `crown-keep-models-${APP_VERSION}`,
              expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 90 },
            },
          },
        ],
      },
      manifest: {
        id: './',
        name: 'Crown & Keep — Medieval RTS',
        short_name: 'Crown & Keep',
        description:
          'A mobile-first medieval real-time strategy skirmish: build, gather, advance ages and command armies in a stylized low-poly world.',
        lang: 'en',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'fullscreen',
        display_override: ['fullscreen', 'standalone', 'minimal-ui'],
        orientation: 'landscape',
        background_color: '#0d1513',
        theme_color: '#17251f',
        categories: ['games', 'strategy'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        screenshots: [
          {
            src: 'icons/screenshot-wide.png',
            sizes: '1280x720',
            type: 'image/png',
            form_factor: 'wide',
            label: 'Command a medieval realm in Crown & Keep',
          },
        ],
        shortcuts: [{ name: 'New Skirmish', short_name: 'Skirmish', url: './?new=1' }],
      },
    }),
  ],
}));
