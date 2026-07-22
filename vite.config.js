import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Two ways to run this:
//
// 1. Development (hot reload): `npm run dev` starts Vite's own dev server
//    on port 5173. The proxy below forwards /api/* calls to the Flask
//    backend on port 8000, so you still need `python app.py` running in
//    another terminal, but you get instant reload on every file save.
//
// 2. Production: `npm run build` outputs static files to dist/. Flask
//    serves those directly (see backend/app.py) — at that point there's
//    just one process on port 8000, no separate frontend server at all.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
  },
})
