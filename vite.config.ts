import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

// Library build configuration
export default defineConfig({
  plugins: [react()],
  // Only copy hashed/aliased assets; do not copy vendor originals under public/js
  publicDir: resolve(__dirname, 'public/assets'),
  build: {
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      name: 'UniversalVideoComponent',
      formats: ['es', 'cjs'],
      fileName: (format) => (format === 'es' ? 'index.mjs' : 'index.cjs'),
    },
    sourcemap: true,
    rollupOptions: {
      external: [],
    },
    emptyOutDir: false,
  },
});
