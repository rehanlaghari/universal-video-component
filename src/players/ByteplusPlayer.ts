import { BaseVideoPlayer } from '../BaseVideoPlayer';
import type { IVideoPlayer } from '../interfaces';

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

  constructor(container?: HTMLDivElement | null, scriptPath: string = '/js/veplayer/index.min.js', cssPath: string = '/js/veplayer/index.min.css') {
    super(container);
    this.scriptPath = scriptPath;
    this.cssPath = cssPath;
  }

  async initPlayer(action: string, sourceConfig: string): Promise<void> {
    await ensureVePlayerLoaded(this.scriptPath, this.cssPath);

    const container = this.getContainer();
    if (!container) throw new Error('ByteplusPlayer requires a container element');
    if (!container.id) container.id = `vp_${Math.random().toString(36).slice(2)}`;

    const url = parseSourceConfig(sourceConfig);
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
    } else if (url) {
      try {
        await this.vp.switchURL(url);
      } catch {}
    }

    await super.initPlayer(action, sourceConfig);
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
    if (this.vp) {
      try { await this.vp.destroy(); } catch {}
      this.vp = null;
    }
    await super.destroyAll();
  }
}
