#!/usr/bin/env node
import { promises as fs } from 'fs';
import path from 'path';

const ROOT = process.cwd();
const paths = [
  path.join(ROOT, 'public', 'js', 'theoplayer'),
  path.join(ROOT, 'public', 'js', 'veplayer'),
  path.join(ROOT, 'public', 'js', 'nanoplayer.5.min.js'),
];

async function rm(p) {
  try {
    await fs.rm(p, { recursive: true, force: true });
    console.log('[strip-originals] removed', p);
  } catch (e) {
    console.warn('[strip-originals] skip', p);
  }
}

async function main() {
  for (const p of paths) await rm(p);
}

main().catch((e) => { console.error(e); process.exit(1); });

