import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { VitePWA } from 'vite-plugin-pwa';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import pkg from './package.json' with { type: 'json' };

const APP_VERSION = pkg.version;

/** The models of every people but the first are fetched only when it is chosen: fingerprint and size of each. */
const PACKS = Object.fromEntries(
  readdirSync('public/models')
    .filter((name) => /^folk_(?!crown\.).+\.ckp$/.test(name))
    .map((name) => {
      const bytes = readFileSync(resolve('public/models', name));
      return [name.slice(5, -4), [createHash('sha256').update(bytes).digest('hex').slice(0, 10), bytes.length]];
    }),
);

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
  define: { __APP_VERSION__: JSON.stringify(APP_VERSION), __PACKS__: JSON.stringify(PACKS) },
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
      includeAssets: ['icons/favicon.svg', 'icons/apple-touch-icon.png'],
      workbox: {
        cacheId: `crown-and-keep-${APP_VERSION}`,
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,webp,webmanifest,ckp}'],
        globIgnores: ['icons/screenshot-*', ...Object.keys(PACKS).map((civ) => `models/folk_${civ}.ckp`)],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
      manifest: {
        id: './',
        name: 'Crown & Keep',
        short_name: 'Crown & Keep',
        description:
          'An original medieval real-time strategy game: gather, build, defend the hall and win back a broken crown. Skirmish and campaign, offline, in English and Italian.',
        lang: 'en',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        display_override: ['fullscreen', 'standalone', 'minimal-ui'],
        orientation: 'any',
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
          { src: 'icons/screenshot-wide.jpg', sizes: '1280x720', type: 'image/jpeg', form_factor: 'wide', label: 'A battle at the edge of the village' },
          { src: 'icons/screenshot-phone.jpg', sizes: '1350x624', type: 'image/jpeg', label: 'The same village on a phone' },
        ],
      },
    }),
  ],
}));
