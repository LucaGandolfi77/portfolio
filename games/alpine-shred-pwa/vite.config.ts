import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import basicSsl from '@vitejs/plugin-basic-ssl';

const useHttps = process.env.VITE_HTTPS === 'true';
const APP_VERSION = process.env.npm_package_version || '2.0.0';

export default defineConfig({
  base: './',
  plugins: [
    ...(useHttps ? [basicSsl()] : []),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: [
        'icons/icon-192.svg',
        'icons/icon-192.png',
        'icons/icon-512.svg',
        'icons/icon-512.png',
        'icons/icon-maskable.png',
        'models/**/*.glb',
        'textures/**/*.{webp,ktx2,png}',
        'draco/**/*'
      ],
      manifest: {
        id: './',
        name: 'ALPINE SHRED — Alpenglow Edition',
        short_name: 'Alpine Shred',
        description:
          'Downhill 3D skiing and snowboarding PWA: carve powder, launch big air kickers, lock into rails, ride the Daily Descent, share result cards and stomp combos under the alpenglow.',
        lang: 'en',
        theme_color: '#0d1628',
        background_color: '#0c1322',
        display: 'standalone',
        orientation: 'landscape',
        scope: './',
        start_url: './',
        categories: ['games', 'sports', 'entertainment'],
        screenshots: [
          {
            src: 'screenshots/daily-descent.png',
            sizes: '1280x720',
            type: 'image/png',
            form_factor: 'wide',
            label: 'Daily Descent gameplay'
          },
          {
            src: 'screenshots/mountain-map.png',
            sizes: '1280x720',
            type: 'image/png',
            form_factor: 'wide',
            label: 'Mountain Map'
          }
        ],
        shortcuts: [
          {
            name: 'Play Slopestyle',
            short_name: 'Slopestyle',
            description: '2,500 m medal run',
            url: './?mode=slopestyle',
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }]
          },
          {
            name: 'Daily Descent',
            short_name: 'Daily',
            description: "Today's seeded 1,500 m challenge",
            url: './?mode=daily',
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }]
          },
          {
            name: 'Endless Freeride',
            short_name: 'Endless',
            description: 'Endless freeride mountain',
            url: './?mode=endless',
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }]
          }
        ],
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icons/icon-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        cacheId: `alpine-shred-pwa-${APP_VERSION}`,
        navigateFallback: 'index.html',
        globPatterns: ['**/*.{js,css,html,svg,png,webp,ktx2,glb,wasm}'],
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /\.(?:glb|gltf|ktx2|webp|wasm)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'alpine-3d-assets-v1',
              expiration: {
                maxEntries: 64,
                maxAgeSeconds: 60 * 60 * 24 * 30
              }
            }
          }
        ]
      },
      devOptions: {
        enabled: true,
        type: 'module'
      }
    })
  ],
  server: {
    host: true,
    port: 5174,
    strictPort: false
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three']
        }
      }
    }
  }
});
