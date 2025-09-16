import { ensureScript, ensureCss } from '../../src/utils/ScriptLoader';

const out = document.getElementById('out')!;

function log(msg: string, cls?: string) {
  const p = document.createElement('div');
  p.textContent = msg;
  if (cls) p.className = cls;
  out.appendChild(p);
}

async function run() {
  try {
    // Load the test script twice; it should only execute once (increment var once)
    await ensureScript('/test/test-script.js');
    await ensureScript('/test/test-script.js');
    const v = (window as any).__sl_test || 0;
    if (v === 1) log('Script ensureScript dedup PASS', 'pass'); else log(`Script dedup FAIL (value=${v})`, 'fail');

    // Load a CSS file twice; only one link should exist
    await ensureCss('/test/test-style.css');
    await ensureCss('/test/test-style.css');
    const links = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).filter((l) => (l as HTMLLinkElement).href.includes('/test/test-style.css'));
    if (links.length === 1) log('CSS ensureCss dedup PASS', 'pass'); else log(`CSS dedup FAIL (links=${links.length})`, 'fail');

    log('Done');
  } catch (e) {
    log(`Error: ${(e as any)?.message || e}`, 'fail');
  }
}

run();

