import { defineConfig, type Plugin } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/** Dev server only: serves the private local student data (never part of a build) so "npm run dev:real" can preview real data. */
function localPreviewData(): Plugin {
  return {
    name: 'local-preview-data', apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__local/real-db.json', (_req, res) => {
        const f = path.resolve(process.cwd(), 'private-data/real-db.json');
        if (!fs.existsSync(f)) { res.statusCode = 404; res.end('missing'); return; }
        res.setHeader('Content-Type', 'application/json'); res.setHeader('X-Stamp', String(fs.statSync(f).mtimeMs)); res.end(fs.readFileSync(f));
      });
    },
  };
}

export default defineConfig({
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  server: { port: 5176, strictPort: true },
  preview: { port: 4173 },
  plugins: [
    react(),
    localPreviewData(),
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
