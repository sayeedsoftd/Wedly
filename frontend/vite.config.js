import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const CRAWLER_UA_RE = /facebookexternalhit|whatsapp|telegrambot|twitterbot|linkedinbot|slackbot|discordbot|pinterest|googlebot/i

export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-motion': ['framer-motion', 'lucide-react'],
          'vendor-export': ['jspdf', 'html-to-image', 'jszip'],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/tests/setupTests.js'],
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/robots.txt': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/sitemap.xml': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/invite': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        bypass(req) {
          const ua = req.headers['user-agent'] || ''
          if (CRAWLER_UA_RE.test(ua)) {
            return null
          }
          return req.url
        },
      },
    },
  },
})
