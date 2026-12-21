import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

const APP_VERSION = pkg.version;

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/three')) return 'three';
        }
      }
    }
  },
  server: { host: true, port: 5179 },
  preview: { host: true, port: 4179 },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      includeAssets: ['icons/favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'screens/shot-wide.png'],
      workbox: {
        cacheId: `les-miserables-aube-des-ombres-${APP_VERSION}`,
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff2}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true
      },
      manifest: {
        id: './',
        name: "Les Misérables — L'Aube des Ombres",
        short_name: 'Aube des Ombres',
        description:
          "Dark gothic paper-theatre 3D action-adventure inspired by Victor Hugo's Les Misérables: fight the demons of misery, kindle hope and bring the dawn. EN/IT offline PWA.",
        lang: 'it',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        display_override: ['window-controls-overlay', 'standalone', 'fullscreen'],
        orientation: 'landscape',
        background_color: '#0b0810',
        theme_color: '#e3b45c',
        categories: ['games', 'entertainment'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ],
        screenshots: [
          { src: 'screens/shot-wide.png', sizes: '1280x720', type: 'image/png', form_factor: 'wide' },
          { src: 'screens/shot-tall.png', sizes: '750x1334', type: 'image/png', form_factor: 'narrow' }
        ],
        shortcuts: [
          { name: 'Sanctuaire de Myriel', short_name: 'Sanctuaire', url: './?start=hub' },
          { name: 'Théâtre des Ombres', short_name: 'Théâtre', url: './?start=theatre' }
        ]
      }
    })
  ]
});
