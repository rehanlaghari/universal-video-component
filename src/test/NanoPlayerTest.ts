import { NanoStreamPlayer } from '../players/NanoStreamPlayer';
import { StreamConfig, StreamConfigHelper } from '../config/StreamConfig';

function qs(name: string): string | null {
  return new URLSearchParams(location.search).get(name);
}

function log(statusEl: HTMLElement, msg: string) {
  statusEl.textContent = `status: ${msg}`;
  // also echo to console for debugging
  // eslint-disable-next-line no-console
  console.log('[NanoTest]', msg);
}

let player: NanoStreamPlayer | null = null;
let isMobileMode = false;

async function init() {
  const statusEl = document.getElementById('status')!;
  const container = document.getElementById('player') as HTMLDivElement | null;
  const vidSelect = document.getElementById('vidSelect') as HTMLSelectElement | null;

  if (!container) throw new Error('Missing #player container');

  // Load streams config and populate select with nano streams
  const helper = new StreamConfigHelper();
  const cfg: StreamConfig = await helper.load();
  const nanoStreams = helper.getNanoStreams(cfg);
  if (vidSelect) {
    vidSelect.innerHTML = '';
    for (const s of nanoStreams as any) {
      const opt = document.createElement('option');
      opt.value = s.streamId;
      opt.textContent = s.streamId;
      vidSelect.appendChild(opt);
    }
  }

  player = new NanoStreamPlayer(container, '/js/nanoplayer.5.min.js');

  // wire simple callback to show internal events
  player.setPlayerCallbackEvents((type: string) => {
    log(statusEl, type);
  });

  async function doInit() {
    const selectedVid = vidSelect?.value;
    const entry = (nanoStreams as any).find((s: any) => s.streamId === selectedVid) || nanoStreams[0];
    if (!entry) {
      log(statusEl, 'error:no-nano-stream');
      return;
    }
    // Merge global nano defaults, if any
    const finalConfig = helper.buildNanoConfig(cfg, entry);
    try {
      await player!.initPlayer(JSON.stringify(finalConfig));
      log(statusEl, 'ready');
    } catch (e) {
      log(statusEl, 'error:init');
      // eslint-disable-next-line no-console
      console.error(e);
    }
  }

  async function doPlay() {
    try {
      await player!.play();
      log(statusEl, 'playing');
    } catch (e) {
      log(statusEl, 'error:play');
      console.error(e);
    }
  }

  async function doPause() {
    try {
      await player!.pause();
      log(statusEl, 'paused');
    } catch (e) {
      log(statusEl, 'error:pause');
      console.error(e);
    }
  }

  async function doStop() {
    try {
      await player!.stop();
      log(statusEl, 'stopped');
    } catch (e) {
      log(statusEl, 'error:stop');
      console.error(e);
    }
  }

  async function doDestroy() {
    try {
      await player!.destroyAll();
      log(statusEl, 'destroyed');
    } catch (e) {
      log(statusEl, 'error:destroy');
      console.error(e);
    }
  }

  // Buttons
  document.getElementById('btnInit')?.addEventListener('click', doInit);
  document.getElementById('btnPlay')?.addEventListener('click', doPlay);
  document.getElementById('btnPause')?.addEventListener('click', doPause);
  document.getElementById('btnStop')?.addEventListener('click', doStop);
  document.getElementById('btnDestroy')?.addEventListener('click', doDestroy);

  // Mobile/PC toggle (styling only; does not change userAgent)
  const mobileSwitch = document.getElementById('mobileSwitch') as HTMLInputElement | null;
  const root = document.documentElement;
  const applyMode = () => {
    if (isMobileMode) root.classList.add('mobile');
    else root.classList.remove('mobile');
  };
  mobileSwitch?.addEventListener('change', () => {
    isMobileMode = !!mobileSwitch.checked;
    applyMode();
  });
  // if provided in query (?mobile=1)
  if (qs('mobile') === '1') {
    isMobileMode = true;
    if (mobileSwitch) mobileSwitch.checked = true;
  }
  applyMode();

  // Auto-init first available nano stream
  if ((qs('auto') ?? '1') === '1') doInit();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
