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
        'icons/apple-touch-icon.png',
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/icon-192.svg',
        'icons/icon-512.svg',
        'draco/**/*',
        'models/**/*.glb',
        'textures/**/*.{webp,ktx2}'
      ],
      manifest: {
        name: 'AEROSTRIKE: Global 3D Flight & Dogfight',
        short_name: 'AEROSTRIKE',
        description: 'Mobile-first 60 FPS 3D aerial combat & world flight PWA inspired by Metalstorm.',
        theme_color: '#07111a',
        background_color: '#07111a',
        display: 'fullscreen',
        orientation: 'landscape',
        scope: './',
        start_url: './',
        categories: ['games', 'entertainment'],
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable'
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          },
          {
            src: 'icons/icon-192.svg',
            sizes: '192x192',
            type: 'image/svg+xml',
            purpose: 'any'
          }
        ]
      },
      workbox: {
        cacheId: `metalstorm-pwa-${APP_VERSION}`,
        globPatterns: ['**/*.{js,css,html,svg,png,webp,ktx2,glb,wasm}'],
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /\.(?:glb|gltf|ktx2|webp|wasm)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: '3d-assets-cache',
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
    port: 5173,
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
