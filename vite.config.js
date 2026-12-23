import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['blocpoint-fav-white.png', 'blocpoint-fav.png', 'icons/**/*'],
      manifest: {
        id: '/',
        name: 'Blocpoint',
        short_name: 'Blocpoint',
        description: 'Blocpoint | Digital assets, wallets, transfers, SoftPOS, savings, lending and more.',
        theme_color: '#1e1b4b',
        background_color: '#020617',
        display: 'standalone',
        display_override: ['standalone', 'window-controls-overlay'],
        orientation: 'portrait',
        scope: '/',
        start_url: '/auth/login',
        icons: [
          {
            src: '/icons/android/launchericon-48x48.png',
            sizes: '48x48',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/android/launchericon-72x72.png',
            sizes: '72x72',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/android/launchericon-96x96.png',
            sizes: '96x96',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/android/launchericon-144x144.png',
            sizes: '144x144',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/ios/180.png',
            sizes: '180x180',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/android/launchericon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/android/launchericon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/android/launchericon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/icons/android/launchericon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        shortcuts: [
          {
            name: 'Dashboard',
            short_name: 'Home',
            url: '/app/dashboard',
            icons: [{ src: '/icons/android/launchericon-96x96.png', sizes: '96x96', type: 'image/png' }],
          },
          {
            name: 'Wallet',
            short_name: 'Wallet',
            url: '/app/wallet',
            icons: [{ src: '/icons/android/launchericon-96x96.png', sizes: '96x96', type: 'image/png' }],
          },
        ],
        categories: ['finance', 'productivity'],
        screenshots: [
          {
            src: '/blocpoint.png',
            sizes: '1280x720',
            type: 'image/png',
            form_factor: 'wide',
            label: 'Blocpoint Dashboard'
          },
          {
            src: '/blocpoint.png',
            sizes: '720x1280',
            type: 'image/png',
            form_factor: 'narrow',
            label: 'Blocpoint Mobile'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // SPA fallback — any uncached navigation loads the app shell (index.html)
        navigateFallback: 'index.html',
        // Don't intercept API requests with the fallback
        navigateFallbackDenylist: [/^\/api\//, /^\/storage\//],
        runtimeCaching: [
          {
            // Network-first for all API calls with 5s timeout before cache
            urlPattern: ({ url }) => url.pathname.startsWith('/api/v1/'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'blocpoint-workers-api',
              networkTimeoutSeconds: 5,
            },
          },
        ],
      },
      devOptions: {
        enabled: true,
      },
    }),
  ],
})
