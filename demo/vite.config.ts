import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  root: resolve(__dirname),
  // Serve static assets from the repository-level public/ folder
  publicDir: resolve(__dirname, '../public'),
  server: {
    port: 5173,
    // Allow serving files from repo root (for publicDir outside demo root)
    fs: { allow: [resolve(__dirname, '..')] },
  },
  resolve: {
    alias: {
      // Optional: quick alias to library source when importing as '@lib'
      '@lib': resolve(__dirname, '../src'),
    },
  },
});
