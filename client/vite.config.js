import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Dev: the browser only talks to :5173; Vite forwards /api and /uploads to the backend. No CORS, no URL mismatch.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:5001', '/uploads': 'http://localhost:5001' } },
});
