import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import { localePages, SOCIAL_IMAGE } from './scripts/locale-pages.js'

// Strict Content Security Policy (design §2, §6). Ishizue makes no request to
// any other origin, ever, so everything is 'self' and never relaxed at
// runtime. Added only to the production build because the dev server injects
// inline styles for hot reloading. Copied from Engawa.
export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "media-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ')

function contentSecurityPolicy() {
  return {
    name: 'ishizue-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
      )
    },
  }
}

export default defineConfig({
  // Relative base: works at https://<user>.github.io/ishizue/ and any other path.
  base: './',
  plugins: [
    vue(),
    contentSecurityPolicy(),
    localePages(),
    VitePWA({
      registerType: 'autoUpdate',
      // Registered in src/main.js at the app root, never the origin root
      // (design §2.2): the language pages live one folder down (design §2.4).
      injectRegister: false,
      includeAssets: ['icon.svg', 'favicon.svg', 'favicon.ico', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'],
      manifest: {
        id: './',
        name: 'Ishizue 礎',
        short_name: 'Ishizue',
        description: 'A pocket anchor for stillness amid chaos. No accounts, no tracking.',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f7f4eb',
        theme_color: '#2f3c26', // Koke-fuka, the icon tile (docs/BRAND.md §3)
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        // Caches are named ishizue-*, so Engawa's and Tsugite's are never touched (design §2.2).
        cacheId: 'ishizue',
        // Precache everything, fonts and data included, so Ishizue works fully offline.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,json,woff2}'],
        // The link-preview card is for other sites, not for the app offline.
        globIgnores: [SOCIAL_IMAGE],
        // A new release takes over at once; src/services/updates.js then
        // brings open pages up to date, waiting for a breathing session to end.
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.js'],
  },
})
