import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // `npm run dev` serves the UI; the API runs with `npm run dev:worker` on 8787
    proxy: { '/api': 'http://localhost:8787' },
  },
  // No inlined data: URIs: the Content Security Policy only allows fonts and images from our own origin
  build: { sourcemap: false, target: 'es2022', assetsInlineLimit: 0 },
})
