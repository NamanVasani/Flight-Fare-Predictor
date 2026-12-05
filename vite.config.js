import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Fixed local port (see PROJECT/.cursor/rules/local-ports.mdc). strictPort makes
// Vite fail loudly instead of silently picking another port.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5174, strictPort: true },
  preview: { port: 5174, strictPort: true },
  test: { environment: 'node', include: ['src/**/*.test.js'] },
})
