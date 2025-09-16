import { BaseVideoPlayer } from '../BaseVideoPlayer';
import type { IVideoPlayer } from '../interfaces';
import type { StreamEntry } from '../config/StreamConfig';

declare global {
  interface Window {
    THEOplayer?: any;
  }
}

type TheoCtorOptions = {
  license: string;
  libraryLocation?: string;
  ui?: { enabled?: boolean };
};

type TheoInstance = any;

async function ensureTheoLoaded(scriptSrc?: string, cssHref?: string): Promise<void> {
  if (cssHref) {
    const hasCss = Array.from(document.styleSheets).some(
      (s) => (s.ownerNode as HTMLLinkElement)?.href?.includes(cssHref as string),
    );
    if (!hasCss) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = cssHref;
      document.head.appendChild(link);
    }
  }
  if (window.THEOplayer) return;
  if (!scriptSrc) return; // assume provided via script tag
  await new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = scriptSrc;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Failed to load THEOplayer script'));
    document.head.appendChild(s);
  });
}

function parseTheoSource(sourceConfig: string): { kind: 'raw' | 'simple' | 'empty'; payload?: any } {
  try {
    const obj = JSON.parse(sourceConfig);
    if (obj && typeof obj === 'object') {
      if (Array.isArray((obj as any).sources)) return { kind: 'raw', payload: obj };
      if (Array.isArray(obj as any)) return { kind: 'raw', payload: { sources: obj } };
      if ('type' in obj && 'src' in obj) return { kind: 'raw', payload: { sources: [obj] } };
      if ('src' in obj) return { kind: 'simple', payload: { src: (obj as any).src, type: (obj as any).type } };
    }
  } catch {}
  if (sourceConfig && /^(https?:)?\/\//.test(sourceConfig)) {
    // Try to infer type from extension
    const lower = sourceConfig.toLowerCase();
    const type = lower.endsWith('.m3u8')
      ? 'application/x-mpegURL'
      : lower.endsWith('.mpd')
      ? 'application/dash+xml'
      : undefined;
    return { kind: 'simple', payload: { src: sourceConfig, type } };
  }
  return { kind: 'empty' };
}

export class TheoPlayer extends BaseVideoPlayer implements IVideoPlayer {
  private player: TheoInstance | null = null;
  private opts: TheoCtorOptions;
  private scriptPath?: string;
  private cssPath?: string;
  private lastSource: any | null = null;
  private stopped = false;

  constructor(
    container?: HTMLDivElement | null,
    license: string = '',
    libraryLocation: string = '/js/theoplayer/',
    scriptPath: string = '/js/theoplayer/THEOplayer.chromeless.js',
    cssPath?: string,
  ) {
    super(container);
    this.opts = { license, libraryLocation, ui: { enabled: false } };
    this.scriptPath = scriptPath;
    this.cssPath = cssPath;
  }

  // Overloads to satisfy IVideoPlayer while preserving existing usage
  async initPlayer(source: StreamEntry): Promise<void>;
  async initPlayer(source: string): Promise<void>;
  async initPlayer(source: any): Promise<void> {
    await ensureTheoLoaded(this.scriptPath, this.cssPath);

    const container = this.getContainer();
    if (!container) throw new Error('TheoPlayer requires a container element');
    if (!container.id) container.id = `theo_${Math.random().toString(36).slice(2)}`;

    if (!this.player) {
      const ChromelessCtor = (window as any).THEOplayer?.ChromelessPlayer;
      const LegacyCtor = (window as any).THEOplayer?.Player || (window as any).THEOplayer;
      const Ctor = ChromelessCtor || LegacyCtor;
      if (!Ctor) throw new Error('THEOplayer (chromeless) not available');
      this.player = new Ctor(container, this.opts);
    }

    const parsed = typeof source === 'string' ? parseTheoSource(source) : { kind: 'raw', payload: source } as any;
    try {
      if (parsed.kind === 'raw' && parsed.payload) {
        this.lastSource = parsed.payload;
        this.player.source = this.lastSource;
      } else if (parsed.kind === 'simple' && parsed.payload) {
        const { src, type } = parsed.payload;
        this.lastSource = { sources: [{ src, type }] };
        this.player.source = this.lastSource;
      }
      this.stopped = false;
    } catch {}

    await super.initPlayer(source as any);
  }

  async play(): Promise<void> {
    if (this.player) {
      try {
        if (this.stopped && this.lastSource) {
          this.player.source = this.lastSource;
          this.stopped = false;
        }
        await this.player.play();
      } catch {
        // Fallback: recreate chromeless player instance and reapply source
        try {
          const container = this.getContainer();
          const ChromelessCtor = (window as any).THEOplayer?.ChromelessPlayer;
          const LegacyCtor = (window as any).THEOplayer?.Player || (window as any).THEOplayer;
          const Ctor = ChromelessCtor || LegacyCtor;
          if (container && Ctor) {
            try { this.player.destroy?.(); } catch {}
            this.player = new Ctor(container, this.opts);
            if (this.lastSource) {
              this.player.source = this.lastSource;
            }
            await this.player.play();
            this.stopped = false;
          }
        } catch {
          // ignore
        }
      }
    }
    await super.play();
  }

  async pause(): Promise<void> {
    if (this.player) {
      try { await this.player.pause(); } catch {}
    }
    await super.pause();
  }

  async stop(): Promise<void> {
    if (this.player) {
      try { await this.player.pause(); } catch {}
      // Mark as stopped; next play() will reapply source if necessary
      this.stopped = true;
    }
    await super.stop();
  }

  setMuted(flag: boolean): void {
    if (this.player) {
      try { this.player.muted = !!flag; } catch {}
    }
    super.setMuted(flag);
  }

  getMuted(): boolean | undefined {
    try { if (this.player) return !!this.player.muted; } catch {}
    return super.getMuted();
  }

  getVolume(): number {
    try { if (this.player && typeof this.player.volume === 'number') return this.player.volume; } catch {}
    return super.getVolume();
  }

  setVolume(value: number): void {
    try { if (this.player) this.player.volume = Math.max(0, Math.min(1, value)); } catch {}
    super.setVolume(value);
  }

  async setVid(vid: string): Promise<void> {
    if (this.player) {
      try {
        this.lastSource = { sources: [{ src: vid }] };
        this.player.source = this.lastSource;
        this.stopped = false;
      } catch {}
    }
    await super.setVid(vid);
  }

  async selectStream(index: any): Promise<void> { await super.selectStream(index); }
  async setResolution(index: any): Promise<void> { await super.setResolution(index); }

  async destroyAll(): Promise<void> {
    if (this.player) {
      try { this.player.destroy?.(); } catch {}
      this.player = null;
    }
    await super.destroyAll();
  }
}
