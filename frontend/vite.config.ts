import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// `--ink` in theme.css
const INK = '#0b241a'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // Keeps the app itself on the phone, so that it opens without signal. A new version is used
    // once the app was closed, so nothing changes during a Round.
    VitePWA({
      registerType: 'prompt',
      injectRegister: 'script-defer',
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'] },
      manifest: {
        name: 'Golf Journal',
        short_name: 'Golf Journal',
        description: 'See where your strokes go.',
        id: '/',
        start_url: '/',
        display: 'standalone',
        background_color: INK,
        theme_color: INK,
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
  // The backend and Supabase only accept this address, so never move to another port.
  server: { port: 5173, strictPort: true },
})
