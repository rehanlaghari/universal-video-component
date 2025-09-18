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
          name: 'ensure-veplayer-plugins',
          apply: 'build',
          async buildStart() {
            // Ensure BytePlus plugin files are present under public/assets/p so they are copied into dist
            const repoRoot = resolve(__dirname, '..');
            const destDir = path.join(repoRoot, 'public', 'assets', 'p', 'veplayer', 'plugin');
            const srcCandidates = [
              path.join(repoRoot, 'public', 'js', 'veplayer', 'plugin'),
              path.join(repoRoot, 'node_modules', '@byteplus', 'veplayer', 'plugin'),
            ];
            const exists = (p: string) => { try { return fs.existsSync(p); } catch { return false; } };
            if (!exists(destDir)) {
              fs.mkdirSync(destDir, { recursive: true });
            }
            const copyIfAny = (from: string) => {
              try {
                if (!exists(from)) return false;
                const ents = fs.readdirSync(from);
                for (const name of ents) {
                  const src = path.join(from, name);
                  const st = fs.statSync(src);
                  if (st.isFile()) {
                    fs.copyFileSync(src, path.join(destDir, name));
                  }
                }
                return true;
              } catch { return false; }
            };
            let copied = false;
            for (const c of srcCandidates) { if (copyIfAny(c)) { copied = true; break; } }
            if (!copied) {
              this.warn('[demo] BytePlus plugin folder not found; plugins may fail to load');
            }
          },
        },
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
