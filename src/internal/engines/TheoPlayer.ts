import { BaseVideoPlayer } from '../../BaseVideoPlayer';
import type { IVideoPlayer } from '../../interfaces';
import type { StreamEntry } from '../../config/StreamConfig';
import { ensureCss, ensureScript } from '../../utils/ScriptLoader';
import { getVendorAssets } from '../../utils/AssetAliases';
import type { ChromelessPlayer } from 'theoplayer';

declare global { interface Window { THEOplayer?: any; } }

type TheoCtorOptions = { license: string; libraryLocation?: string; ui?: { enabled?: boolean } };
type TheoInstance = ChromelessPlayer | any;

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
    const lower = sourceConfig.toLowerCase();
    const type = lower.endsWith('.m3u8') ? 'application/x-mpegURL' : lower.endsWith('.mpd') ? 'application/dash+xml' : undefined;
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
  // Debug event wiring (optional: used to log media readiness vs. first frame)
  private debugBound = false;
  private debugHandlers: Record<string, (ev?: any) => void> = {};
  private firstFrameDone = false;
  private playingEmitted = false;

  constructor(
    container?: HTMLDivElement | null,
    license: string = '',
    libraryLocation: string = '/js/theoplayer/',
    scriptPath?: string,
    cssPath?: string,
    assetsOverride?: { script?: string; css?: string },
  ) {
    super(container);
    this.opts = { license, libraryLocation, ui: { enabled: false } };
    const assets = getVendorAssets('theo');
    const over = assetsOverride || {};
    this.scriptPath = over.script || scriptPath || assets.script;
    this.cssPath = over.css || cssPath || assets.css;
  }

  // Overloads to satisfy IVideoPlayer while preserving existing usage
  async initPlayer(source: StreamEntry): Promise<void>;
  async initPlayer(source: string): Promise<void>;
  async initPlayer(source: any): Promise<void> {
    if (this.cssPath) await ensureCss(this.cssPath);
    if (this.scriptPath) await ensureScript(this.scriptPath);

    const container = this.getContainer();
    if (!container) throw new Error('TheoPlayer requires a container element');
    if (!container.id) container.id = `theo_${Math.random().toString(36).slice(2)}`;

    if (!this.player) {
      const ChromelessCtor = (window as any).THEOplayer?.ChromelessPlayer;
      const LegacyCtor = (window as any).THEOplayer?.Player || (window as any).THEOplayer;
      const Ctor = ChromelessCtor || LegacyCtor;
      if (!Ctor) throw new Error('THEOplayer (chromeless) not available');
      this.player = new Ctor(container, this.opts);
      this.attachEngineEvents();
    }

    const parsed = typeof source === 'string' ? parseTheoSource(source) : ({ kind: 'raw', payload: source } as any);
    try {
      // Reset readiness flags for a new source
      this.firstFrameDone = false;
      this.playingEmitted = false;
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

  private attachEngineEvents() {
    if (this.debugBound || !this.player) return;
    const p: any = this.player as any;
    const evs = ['play', 'canplay', 'loadeddata', 'playing'];
    for (const name of evs) {
      const fn = () => {
        try {
          const ve: HTMLVideoElement | undefined = p.videoElement;
          const info = {
            event: name,
            t: Date.now(),
            ct: typeof p.currentTime === 'number' ? p.currentTime : (ve?.currentTime ?? undefined),
            rs: ve?.readyState,
            vw: ve?.videoWidth,
            vh: ve?.videoHeight,
            muted: !!p.muted,
          };
          // eslint-disable-next-line no-console
          if (name === 'loadeddata' && !this.firstFrameDone) {
            this.firstFrameDone = true;
            // Do not control spinner/preview here; signal readiness upward
            try { this.emitTelemetry('engine:loadeddata' as any, { engine: 'theo' }); } catch {}
          }
          if (name === 'playing' && !this.playingEmitted) {
            this.playingEmitted = true;
            try { this.emitTelemetry('engine:playing' as any, { engine: 'theo' }); } catch {}
          }
        } catch {
          // eslint-disable-next-line no-console
          console.log('[THEO]', name);
        }
      };
      this.debugHandlers[name] = fn;
      try { p.addEventListener?.(name, fn); } catch {}
      try { if (!p.addEventListener && p.on) p.on(name, fn); } catch {}
      try { p.videoElement?.addEventListener?.(name as any, fn, { once: false }); } catch {}
    }
    this.debugBound = true;
  }

  private detachDebugEvents() {
    if (!this.debugBound || !this.player) return;
    const p: any = this.player as any;
    for (const [name, fn] of Object.entries(this.debugHandlers)) {
      try { p.removeEventListener?.(name, fn); } catch {}
      try { p.off?.(name, fn); } catch {}
      try { p.videoElement?.removeEventListener?.(name as any, fn); } catch {}
    }
    this.debugHandlers = {};
    this.debugBound = false;
  }

  async play(): Promise<void> {
    if (this.player) {
      try {
        if (this.stopped && this.lastSource) { this.player.source = this.lastSource; this.stopped = false; }
        await this.player.play();
      } catch {
        try {
          const container = this.getContainer();
          const ChromelessCtor = (window as any).THEOplayer?.ChromelessPlayer;
          const LegacyCtor = (window as any).THEOplayer?.Player || (window as any).THEOplayer;
          const Ctor = ChromelessCtor || LegacyCtor;
          if (container && Ctor) {
            try { this.player.destroy?.(); } catch {}
            this.player = new Ctor(container, this.opts);
            if (this.lastSource) { this.player.source = this.lastSource; }
            this.attachEngineEvents();
            await this.player.play();
            this.stopped = false;
          }
        } catch { /* ignore */ }
      }
    }
    await super.play();
  }

  async pause(): Promise<void> { if (this.player) { try { await this.player.pause(); } catch {} } await super.pause(); }
  async stop(): Promise<void> { if (this.player) { try { await this.player.pause(); } catch {} this.stopped = true; } await super.stop(); }

  setMuted(flag: boolean): void { if (this.player) { try { this.player.muted = !!flag; } catch {} } super.setMuted(flag); }
  getMuted(): boolean | undefined { try { if (this.player) return !!this.player.muted; } catch {} return super.getMuted(); }
  getVolume(): number { try { if (this.player && typeof this.player.volume === 'number') return this.player.volume; } catch {} return super.getVolume(); }
  setVolume(value: number): void { try { if (this.player) this.player.volume = Math.max(0, Math.min(1, value)); } catch {} super.setVolume(value); }

  // setVid removed; use initPlayer with new source payload

  async destroyAll(): Promise<void> {
    if (this.player) {
      try { this.detachDebugEvents(); } catch {}
      try { this.player.destroy?.(); } catch {}
      this.player = null;
    }
    await super.destroyAll();
  }
}
