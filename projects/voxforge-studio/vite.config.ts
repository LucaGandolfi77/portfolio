import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

const APP_VERSION = pkg.version;

/**
 * Reads the whole body before caching. Streaming a large response (14-18 MB) straight into the
 * Cache API can fail with "Cache.put() encountered a network error", which silently broke offline use.
 * Workbox copies this function into the service worker, so it must stay self-contained.
 */
const bufferBeforeCaching = {
  cacheWillUpdate: async ({ response }: { response: Response }) => {
    if (response.type === 'opaque') return response;
    if (response.status !== 200) return null;
    return new Response(await response.arrayBuffer(), { status: 200, headers: response.headers });
  },
};

export default defineConfig({
  base: './',
  worker: {
    format: 'es',
  },
  optimizeDeps: {
    exclude: ['kokoro-js', '@mintplex-labs/piper-tts-web', 'onnxruntime-web'],
  },
  build: {
    outDir: 'site',
    emptyOutDir: true,
    target: 'es2022',
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 1800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('pdfjs-dist')) return 'pdfjs';
          if (id.includes('jszip')) return 'jszip';
          if (id.includes('@breezystack/lamejs')) return 'lamejs';
        },
      },
    },
  },
  server: {
    host: true,
    port: 5174,
  },
  preview: {
    host: true,
    port: 4174,
  },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      workbox: {
        cacheId: `voxforge-studio-${APP_VERSION}`,
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        runtimeCaching: [
          {
            // onnxruntime wasm (14-21 MB) is above the precache limit: cache it on first use for offline.
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.endsWith('.wasm'),
            handler: 'CacheFirst',
            options: {
              cacheName: `voxforge-wasm-${APP_VERSION}`,
              expiration: { maxEntries: 6 },
              plugins: [bufferBeforeCaching],
            },
          },
          {
            // Piper espeak-ng phonemizer and the transformers.js runtime are served by jsDelivr.
            urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/npm\/(@diffusionstudio\/piper-wasm|@huggingface\/transformers)@/i,
            handler: 'CacheFirst',
            options: {
              cacheName: `voxforge-cdn-runtime-${APP_VERSION}`,
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 90 },
              plugins: [bufferBeforeCaching],
            },
          },
          {
            urlPattern: /^https:\/\/huggingface\.co\/.*\.(onnx|json|bin)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: `voxforge-tts-models-${APP_VERSION}`,
              expiration: {
                maxEntries: 24,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
            },
          },
        ],
      },
      manifest: {
        id: './',
        name: 'VoxForge Studio — Neural TTS to MP3',
        short_name: 'VoxForge',
        description:
          'Convert PDF, EPUB, Markdown, or text into mastered MP3 audiobooks with configurable bitrates & compression using 100% free local SOTA neural TTS (Kokoro-82M & Piper VITS).',
        lang: 'en',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#0b0f19',
        theme_color: '#6366f1',
        categories: ['productivity', 'utilities', 'audio'],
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
