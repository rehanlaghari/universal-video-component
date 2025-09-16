import { BaseVideoPlayer } from '../BaseVideoPlayer';
import type { IVideoPlayer } from '../interfaces';
import type { StreamEntry } from '../config/StreamConfig';

declare global {
  interface Window {
    VePlayer?: any;
  }
}

function parseSourceConfig(sourceConfig: string): string | undefined {
  try {
    const maybe = JSON.parse(sourceConfig);
    if (maybe && typeof maybe.src === 'string') return maybe.src;
  } catch {}
  return sourceConfig || undefined;
}

async function ensureVePlayerLoaded(scriptSrc: string, cssHref?: string): Promise<void> {
  if (cssHref) {
    const hasCss = Array.from(document.styleSheets).some(s => (s.ownerNode as HTMLLinkElement)?.href?.includes(cssHref));
    if (!hasCss) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = cssHref;
      document.head.appendChild(link);
    }
  }
  if (window.VePlayer) return;
  await new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = scriptSrc;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Failed to load VePlayer script'));
    document.head.appendChild(s);
  });
}

export class ByteplusPlayer extends BaseVideoPlayer implements IVideoPlayer {
  private vp: any | null = null;
  private lastUrl: string | undefined;
  private scriptPath: string;
  private cssPath: string;
  private lastPreviewUrl: string | null = null;
  private errorObserver: MutationObserver | null = null;
  private retryAttempts = 0;
  private readonly maxRetryAttempts = 2;

  constructor(container?: HTMLDivElement | null, scriptPath: string = '/js/veplayer/index.min.js', cssPath: string = '/js/veplayer/index.min.css') {
    super(container);
    this.scriptPath = scriptPath;
    this.cssPath = cssPath;
  }

  // Overloads to satisfy IVideoPlayer while allowing URL/string usage
  async initPlayer(source: StreamEntry): Promise<void>;
  async initPlayer(source: string): Promise<void>;
  async initPlayer(source: any): Promise<void> {
    await ensureVePlayerLoaded(this.scriptPath, this.cssPath);
    this.retryAttempts = 0;

    const container = this.getContainer();
    if (!container) throw new Error('ByteplusPlayer requires a container element');
    if (!container.id) container.id = `vp_${Math.random().toString(36).slice(2)}`;

    const url = typeof source === 'string' ? parseSourceConfig(source) : (typeof source?.src === 'string' ? source.src : undefined);
    this.lastUrl = url;

    if (!this.vp) {
      // Minimal live FLV config
      const cfg: any = {
        id: container.id,
        root: container,
        isLive: true,
        url: url,
        streamType: 'flv',
        autoplay: false,
        autoplayMuted: true,
        width: '100%',
        height: '100%',
        controls: false,
        mini: false,
        pip: false,
        download: false,
        cssFullscreen: false,
        screenShot: false,
      };
      const Ctor = window.VePlayer!;
      this.vp = new Ctor(cfg);
      this.attachVePlayerEvents();
      this.enableOverlaySuppression();
    } else if (url) {
      try {
        await this.vp.switchURL(url);
      } catch {}
    }

    await super.initPlayer(source as any);
  }

  async play(): Promise<void> {
    if (this.vp) {
      try { await this.vp.getPlayerInstance()?.play(); } catch {}
    }
    await super.play();
  }

  async pause(): Promise<void> {
    if (this.vp) {
      try { this.vp.getPlayerInstance()?.pause(); } catch {}
    }
    await super.pause();
  }

  async stop(): Promise<void> {
    if (this.vp) {
      try {
        const p = this.vp.getPlayerInstance?.();
        p?.pause?.();
        if (p?.video) p.video.currentTime = 0;
      } catch {}
    }
    await super.stop();
  }

  setMuted(flag: boolean): void {
    if (this.vp) {
      try {
        const p = this.vp.getPlayerInstance?.();
        if (p) p.muted = !!flag;
      } catch {}
    }
    super.setMuted(flag);
  }

  getMuted(): boolean | undefined {
    try {
      const p = this.vp?.getPlayerInstance?.();
      if (p) return !!p.muted;
    } catch {}
    return super.getMuted();
  }

  getVolume(): number {
    try {
      const p = this.vp?.getPlayerInstance?.();
      if (p && typeof p.volume === 'number') return p.volume;
    } catch {}
    return super.getVolume();
  }

  setVolume(value: number): void {
    try {
      const p = this.vp?.getPlayerInstance?.();
      if (p) p.volume = Math.max(0, Math.min(1, value));
    } catch {}
    super.setVolume(value);
  }

  async setVid(vid: string): Promise<void> {
    if (this.vp) {
      try { await this.vp.switchURL(vid); } catch {}
    }
    await super.setVid(vid);
  }

  async selectStream(index: any): Promise<void> {
    await super.selectStream(index);
  }

  async setResolution(index: any): Promise<void> {
    await super.setResolution(index);
  }

  async destroyAll(): Promise<void> {
    if (this.errorObserver) {
      try { this.errorObserver.disconnect(); } catch {}
      this.errorObserver = null;
    }
    if (this.vp) {
      try { await this.vp.destroy(); } catch {}
      this.vp = null;
    }
    await super.destroyAll();
  }

  // Capture preview image URL so we can restore it when BytePlus shows an error UI
  setPreviewImage(url: string | null): void {
    if (url) this.lastPreviewUrl = url;
    super.setPreviewImage(url);
  }

  private attachVePlayerEvents() {
    const inst = this.vp?.getPlayerInstance?.() ?? this.vp;
    const on = (this.vp?.on?.bind(this.vp)) || (inst?.on?.bind(inst));
    if (!on) return;
    const errorHandler = (err?: any) => this.onVendorError(err);
    const events = [
      'error', 'playerror', 'timeout', 'networkerror', 'NETWORK_ERROR', 'ERROR', 'stalled'
    ];
    for (const evt of events) {
      try { on(evt, errorHandler); } catch {}
    }
    // When playback starts/becomes ready, ensure any masks are removed
    const readyHandler = () => { this.retryAttempts = 0; this.hideMasksNow(); };
    const readyEvents = ['play', 'playing', 'canplay', 'canplaythrough', 'loadeddata'];
    for (const evt of readyEvents) {
      try { on(evt, readyHandler); } catch {}
    }
    // Also listen on the underlying HTMLVideoElement if exposed
    try {
      const p = this.vp?.getPlayerInstance?.();
      const v: HTMLVideoElement | undefined = p?.video;
      if (v) {
        ['error', 'stalled', 'abort', 'emptied'].forEach((ev) => {
          try { v.addEventListener(ev as any, handler, { once: false }); } catch {}
        });
      }
    } catch {}
  }

  private onVendorError(err?: any) {
    // Pause underlying playback if possible
    try { this.vp?.getPlayerInstance?.()?.pause?.(); } catch {}
    // Hide any vendor error overlays and show our preview instead
    this.hideErrorOverlaysNow();
    // Spinner visibility is managed by the player; it will auto-hide shortly after play/pause/stop
    if (this.lastPreviewUrl) super.setPreviewImage(this.lastPreviewUrl);
    // Also observe future DOM for overlays being re-added
    const container = this.getContainer();
    if (!container) return;
    if (!this.errorObserver) {
      this.errorObserver = new MutationObserver(() => this.hideErrorOverlaysNow());
      try { this.errorObserver.observe(container, { childList: true, subtree: true }); } catch {}
    }
    // Lightweight auto-retry on transient network errors
    if (this.retryAttempts < this.maxRetryAttempts) {
      this.retryAttempts++;
      const url = this.lastUrl;
      if (url && this.vp) {
        setTimeout(async () => {
          try {
            await this.vp.switchURL(url);
            try { await this.vp.getPlayerInstance?.()?.play?.(); } catch {}
            this.hideMasksNow();
          } catch {}
        }, 1000 * this.retryAttempts);
      }
    }
  }

  private enableOverlaySuppression() {
    // Ensure our overlay root exists and container is marked for CSS suppression
    this.getOverlayRoot();
    // Inject CSS to hide common BytePlus error/status overlays
    const id = 'uvc-veplayer-error-hide-style';
    if (document.getElementById(id)) return;
    const style = document.createElement('style');
    style.id = id;
    style.textContent = `
      .uvc-hide-vendor-overlays .veplayer-error,
      .uvc-hide-vendor-overlays .veplayer_error,
      .uvc-hide-vendor-overlays .veplayer-center-status,
      .uvc-hide-vendor-overlays .veplayer_center_status,
      .uvc-hide-vendor-overlays .veplayer-error-panel,
      .uvc-hide-vendor-overlays .veplayer_error_panel,
      .uvc-hide-vendor-overlays .xgplayer-error,
      .uvc-hide-vendor-overlays .xgplayer-toast,
      .uvc-hide-vendor-overlays .xgplayer-error-panel,
      .uvc-hide-vendor-overlays [class*="error" i],
      .uvc-hide-vendor-overlays [class*="timeout" i],
      .uvc-hide-vendor-overlays .xgplayer-mask,
      .uvc-hide-vendor-overlays .veplayer-mask,
      .uvc-hide-vendor-overlays [class*="mask" i],
      .uvc-hide-vendor-overlays .xgplayer-poster,
      .uvc-hide-vendor-overlays .xgplayer-start {
        display: none !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }
    `;
    document.head.appendChild(style);
  }

  private hideErrorOverlaysNow() {
    const container = this.getContainer();
    if (!container) return;
    const selectors = [
      '.veplayer-error',
      '.veplayer_error',
      '.veplayer-center-status',
      '.veplayer_center_status',
      '.veplayer-error-panel',
      '.veplayer_error_panel',
      '.xgplayer-error',
      '.xgplayer-toast',
      '.xgplayer-error-panel',
      '[class*="error" i]',
      '[class*="timeout" i]',
      '.xgplayer-mask',
      '.veplayer-mask',
      '[class*="mask" i]'
    ].join(',');
    container.querySelectorAll<HTMLElement>(selectors).forEach((el) => {
      el.style.display = 'none';
      el.style.visibility = 'hidden';
      el.style.pointerEvents = 'none';
    });
  }

  private hideMasksNow() {
    const container = this.getContainer();
    if (!container) return;
    const selectors = [
      '.xgplayer-mask',
      '.veplayer-mask',
      '[class*="mask" i]',
      '.xgplayer-poster',
      '.xgplayer-start'
    ].join(',');
    container.querySelectorAll<HTMLElement>(selectors).forEach((el) => {
      el.style.display = 'none';
      el.style.visibility = 'hidden';
      el.style.pointerEvents = 'none';
      el.style.background = 'transparent';
    });
  }
}
