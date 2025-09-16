import { BaseVideoPlayer } from '../BaseVideoPlayer';
import type { IVideoPlayer } from '../interfaces';
import type { StreamEntry } from '../config/StreamConfig';

declare global {
  interface Window {
    NanoPlayer?: any;
    nanoplayer?: any;
  }
}

type NanoPlayerInstance = {
  setup: (config: any) => Promise<any>;
  play: () => Promise<void> | void;
  pause: () => Promise<void> | void;
  stop: () => Promise<void> | void;
  destroy: () => Promise<void> | void;
  setVolume?: (value: number) => void;
  mute?: () => void;
  unmute?: () => void;
};

async function ensureNanoPlayerLoaded(scriptSrc: string): Promise<void> {
  if (window.NanoPlayer || window.nanoplayer) return;
  await new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = scriptSrc;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Failed to load NanoPlayer script at ${scriptSrc}`));
    document.head.appendChild(s);
  });
  // Give the script a tick to attach its global
  await new Promise((r) => setTimeout(r, 0));
  if (!(window.NanoPlayer || window.nanoplayer)) {
    throw new Error('NanoPlayer global not found after loading script. Check script path or version export name.');
  }
}

function parseConfigOrUrl(sourceConfig: string): { config?: any; url?: string } {
  try {
    const cfg = JSON.parse(sourceConfig);
    return { config: cfg };
  } catch {
    return { url: sourceConfig };
  }
}

export class NanoStreamPlayer extends BaseVideoPlayer implements IVideoPlayer {
  private np: NanoPlayerInstance | null = null;
  private lastConfig: any | null = null;
  private scriptPath: string;

  constructor(container?: HTMLDivElement | null, scriptPath: string = '/js/nanoplayer.5.min.js') {
    super(container);
    this.scriptPath = scriptPath;
  }

  // Overloads to satisfy IVideoPlayer while allowing engine-specific usage
  async initPlayer(source: StreamEntry): Promise<void>;
  async initPlayer(source: string): Promise<void>;
  async initPlayer(source: any): Promise<void> {
    await ensureNanoPlayerLoaded(this.scriptPath);

    const container = this.getContainer();
    if (!container) throw new Error('NanoStreamPlayer requires a container element');

    // Create or reuse NanoPlayer instance
    if (!this.np) {
      const Ctor = (window.NanoPlayer || window.nanoplayer);
      if (!Ctor) throw new Error('NanoPlayer constructor not available on window after script load');
      // Ensure an id string exists, as some NanoPlayer builds expect an element id
      if (!container.id) container.id = `np_${Math.random().toString(36).slice(2)}`;
      try {
        this.np = new Ctor(container.id) as NanoPlayerInstance;
      } catch (e) {
        // Some distributions accept the DOM element instead of id
        try {
          this.np = new Ctor(container) as NanoPlayerInstance;
        } catch (_) {
          throw e instanceof Error ? e : new Error('Failed to construct NanoPlayer instance');
        }
      }
    }

    // Accept either a direct config/url string or a prebuilt config object
    let config: any | undefined; let url: string | undefined;
    if (typeof source === 'string') {
      const r = parseConfigOrUrl(source);
      config = r.config; url = r.url;
    } else if (source && typeof source === 'object') {
      config = source;
    }

    // Build a minimal config if only a URL is provided
    const finalConfig = config ?? {
      source: { url },
      playback: { autoplay: false, muted: true },
      style: { controls: false }
    };
    // Ensure autoplay is disabled during init regardless of upstream config
    try {
      const pb: any = (finalConfig as any).playback || ((finalConfig as any).playback = {});
      pb.autoplay = false;
    } catch {}
    this.lastConfig = finalConfig;

    try {
      await this.np.setup(finalConfig);
    } catch (e) {
      // swallow setup errors here; callers can hook into class-level callbacks if needed
    }

    await super.initPlayer(source as any);
  }

  async play(): Promise<void> {
    if (this.np && typeof this.np.play === 'function') {
      try { await this.np.play(); } catch {}
    }
    await super.play();
  }

  async pause(): Promise<void> {
    if (this.np && typeof this.np.pause === 'function') {
      try { await this.np.pause(); } catch {}
    }
    await super.pause();
  }

  async stop(): Promise<void> {
    if (this.np && typeof this.np.stop === 'function') {
      try { await this.np.stop(); } catch {}
    }
    await super.stop();
  }

  setMuted(flag: boolean): void {
    if (this.np) {
      if (flag && this.np.mute) this.np.mute();
      else if (!flag && this.np.unmute) this.np.unmute();
      // Fallback: set volume to 0 when muting
      else if (this.np.setVolume) this.np.setVolume(flag ? 0 : this.getVolume());
    }
    super.setMuted(flag);
  }

  setVolume(value: number): void {
    if (this.np && this.np.setVolume) {
      try { this.np.setVolume(Math.max(0, Math.min(1, value))); } catch {}
    }
    super.setVolume(value);
  }

  async setVid(vid: string): Promise<void> {
    // Re-setup with a new source when possible
    if (this.np) {
      const next = this.lastConfig ? { ...this.lastConfig } : undefined;
      if (next) {
        // Try common locations where URL might live
        if (next.source && typeof next.source === 'object') {
          if ('url' in next.source) next.source.url = vid;
          else if ('h5live' in next.source && next.source.h5live && typeof next.source.h5live === 'object') {
            // Some configs use h5live.server + streamname; if only a URL string is given, set url
            (next.source as any).url = vid;
          }
        } else {
          next.source = { url: vid };
        }
        try {
          await this.np.stop?.();
        } catch {}
        try {
          await this.np.setup(next);
          this.lastConfig = next;
        } catch {}
      }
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
    if (this.np && typeof this.np.destroy === 'function') {
      try { await this.np.destroy(); } catch {}
    }
    this.np = null;
    await super.destroyAll();
  }
}
