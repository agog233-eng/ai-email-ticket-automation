import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Frontend runs on :3000 and forwards /api + /auth to the local backend on :3001.
// The browser never talks to Google, Trello or Telegram directly.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Always resolve exactly one React copy (prevents "Invalid hook call").
  resolve: { dedupe: ['react', 'react-dom'] },
  // Pre-bundle all runtime deps at startup, so Vite never re-optimizes in the middle of a
  // session (that mixes old and new React chunks in an open browser tab).
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
      'react-router-dom',
      'lucide-react',
      'clsx',
      'recharts',
    ],
  },
  server: {
    port: 3000,
    strictPort: true,
    host: 'localhost',
    proxy: {
      '/api': 'http://127.0.0.1:3001',
      '/auth': 'http://127.0.0.1:3001',
    },
  },
  // `vite preview` serves the production build with the same local-only proxy.
  preview: {
    port: 3000,
    strictPort: true,
    host: 'localhost',
    proxy: {
      '/api': 'http://127.0.0.1:3001',
      '/auth': 'http://127.0.0.1:3001',
    },
  },
});
