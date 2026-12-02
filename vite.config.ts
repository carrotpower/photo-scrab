import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  // Shown on the home screen so a viewer can tell which build their phone is running.
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // src/lib/pwa.ts registers the worker itself so it can show the "새 버전" prompt.
      injectRegister: null,
      includeAssets: ['icons/icon.svg', 'fonts/*.woff2', 'fonts/*.ttf'],
      manifest: {
        name: '포토스크랩',
        short_name: '포토스크랩',
        description: '아이와의 추억 사진을 A4 앨범으로 만들어 인쇄하는 도구',
        lang: 'ko',
        display: 'standalone',
        start_url: '.',
        theme_color: '#f1f2f5',
        background_color: '#f1f2f5',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,ttf,png,svg}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
})
