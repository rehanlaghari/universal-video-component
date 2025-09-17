import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import fs from 'fs';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  root: resolve(__dirname),
  // Ensure built asset URLs are relative to the dist folder (not absolute from domain root)
  base: './',
  // Serve static assets from the repository-level public/ folder
  publicDir: resolve(__dirname, '../public'),
  // Remove copied vendor originals from public/js in the final demo bundle
  // so that only hashed/aliased assets are disclosed.
  build: {
    rollupOptions: {
      plugins: [
        {
          name: 'strip-public-js-folder',
          apply: 'build',
          closeBundle(this: any) {
            try {
              const out = path.resolve(__dirname, 'dist');
              const jsDir = path.join(out, 'js');
              if (fs.existsSync(jsDir)) {
                fs.rmSync(jsDir, { recursive: true, force: true });
              }
            } catch {}
          },
        },
      ],
    },
  },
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
