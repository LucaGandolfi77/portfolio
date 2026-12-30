import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

const APP_VERSION = pkg.version;

export default defineConfig({
  root: 'src',
  base: './',
  publicDir: '../public',
  build: {
    outDir: '../site',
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
    port: 5178,
  },
  preview: {
    host: true,
    port: 4178,
  },
  plugins: [
    {
      name: 'solaris-head-icons',
      transformIndexHtml(html) {
        return html.replace(
          '</head>',
          `  <link rel="icon" href="./icons/favicon.svg" type="image/svg+xml" />\n` +
          `    <link rel="apple-touch-icon" href="./icons/icon-192.png" />\n  </head>`
        );
      },
    },
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      workbox: {
        cacheId: `solaris-9-${APP_VERSION}`,
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,glb}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
      manifest: {
        id: './',
        name: 'SOLARIS-9: The Last Gardener',
        short_name: 'SOLARIS-9',
        description:
          'Interactive 3D Film Universe by LumenFrame Pictures: 5 articulated 3D cast rigs with Cutaway & Render Lab, 6 tidally-locked planet dioramas, real-time 60s 3D teaser director, 16 lenticular cards & Premiere Ticket Studio.',
        lang: 'en',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#050811',
        theme_color: '#14e8b4',
        categories: ['entertainment', 'education'],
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
