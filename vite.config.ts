import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  server: { port: 5176, strictPort: true },
  preview: { port: 4173 },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'screenshots/*.png'],
      manifest: {
        name: 'नवनिर्माण अभ्यासिका – Navnirman Abhyasika',
        short_name: 'Abhyasika',
        id: '/',
        lang: 'en-IN',
        categories: ['business', 'productivity', 'education'],
        description: 'Study library management: desks, students, payments, receipts, ID cards and reports.',
        shortcuts: [
          { name: 'Dashboard', url: '/admin', icons: [{ src: 'pwa-192.png', sizes: '192x192' }] },
          { name: 'Desks', url: '/admin/desks', icons: [{ src: 'pwa-192.png', sizes: '192x192' }] },
          { name: 'Payments', url: '/admin/payments', icons: [{ src: 'pwa-192.png', sizes: '192x192' }] },
        ],
        screenshots: [
          { src: 'screenshots/wide.png', sizes: '1280x720', type: 'image/png', form_factor: 'wide', label: 'Dashboard' },
          { src: 'screenshots/narrow.png', sizes: '540x960', type: 'image/png', form_factor: 'narrow', label: 'Dashboard on phone' },
        ],
        theme_color: '#14284B',
        background_color: '#F5F7FC',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff,woff2,webmanifest}'], navigateFallback: '/index.html', maximumFileSizeToCacheInBytes: 5_000_000 },
    }),
  ],
});
