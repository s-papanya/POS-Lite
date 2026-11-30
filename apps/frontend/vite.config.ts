import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Same-origin API calls so the session cookie works without CORS setup.
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
