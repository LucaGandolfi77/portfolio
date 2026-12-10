import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import basicSsl from '@vitejs/plugin-basic-ssl';

const useHttps = process.env.VITE_HTTPS === 'true';
const APP_VERSION = process.env.npm_package_version || '0.1.0';

export default defineConfig({
  base: './',
  plugins: [
    ...(useHttps ? [basicSsl()] : []),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: [
        'icons/icon-192.svg',
        'icons/icon-512.svg',
        'models/**/*.glb',
        'textures/**/*.{webp,ktx2}',
        'audio/**/*.{ogg,mp3,wav}'
      ],
      manifest: {
        name: 'CHRONICLES OF EMPIRES — Mobile 3D RTS',
        short_name: 'Empires RTS',
        description:
          'Playable mobile-first 60 FPS medieval real-time strategy PWA with economy, Age progression, tactical combat, Fog of War, and offline skirmish AI.',
        theme_color: '#1b140d',
        background_color: '#120e09',
        display: 'fullscreen',
        orientation: 'landscape',
        scope: './',
        start_url: './',
        categories: ['games', 'strategy'],
        icons: [
          {
            src: 'icons/icon-192.svg',
            sizes: '192x192',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          },
          {
            src: 'icons/icon-512.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        cacheId: `age-of-empires-pwa-${APP_VERSION}`,
        globPatterns: ['**/*.{js,css,html,svg,png,webp,ktx2,glb,wasm,ogg,mp3}'],
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /\.(?:glb|gltf|ktx2|webp|wasm)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'rts-3d-assets-v1',
              expiration: {
                maxEntries: 96,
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
  worker: {
    format: 'es'
  },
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
