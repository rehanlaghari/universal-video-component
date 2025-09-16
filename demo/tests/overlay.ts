import { BaseVideoPlayer } from '../../src';

const out = document.getElementById('out')!;
const container = document.getElementById('player') as HTMLDivElement;

function log(msg: string, cls?: string) {
  const p = document.createElement('div');
  p.textContent = msg;
  if (cls) p.className = cls;
  out.appendChild(p);
}

async function run() {
  const player = new BaseVideoPlayer(container);
  // Trigger overlay root creation and vendor overlay suppression CSS
  player.setUnmuteOverlay({ label: 'Tap to unmute', position: 'center' });
  // Allow MutationObserver/CSS to apply
  await new Promise((r) => setTimeout(r, 50));

  const bigPlay = container.querySelector('.big-play') as HTMLElement | null;
  const spinner = container.querySelector('.spinner') as HTMLElement | null;

  let ok = true;
  if (bigPlay && getComputedStyle(bigPlay).display !== 'none') { ok = false; log('big-play not hidden', 'fail'); }
  if (spinner && getComputedStyle(spinner).display !== 'none') { ok = false; log('spinner not hidden', 'fail'); }
  if (ok) log('Vendor overlay suppression PASS', 'pass');
}

run();

