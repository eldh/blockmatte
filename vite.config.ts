import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const base = process.env.BASE_PATH || '/';

export default defineConfig({
  base,
  plugins: [
    VitePWA({
      injectRegister: 'script-defer',
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons/*.png', 'icons/icon.svg'],
      manifest: {
        id: base,
        name: 'Blockmatte – ett klurigt äventyr',
        short_name: 'Blockmatte',
        description: 'Utforska blockvärldar, lös kluriga textproblem och samla kristaller.',
        lang: 'sv',
        start_url: base,
        scope: base,
        display: 'standalone',
        theme_color: '#285d45',
        background_color: '#285d45',
        categories: ['education', 'games'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}'],
        cleanupOutdatedCaches: true,
        skipWaiting: false,
        clientsClaim: false,
        navigateFallback: 'index.html',
      },
    }),
  ],
});
