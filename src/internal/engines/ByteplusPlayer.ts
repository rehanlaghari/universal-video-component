import { BaseVideoPlayer } from '../../BaseVideoPlayer';
import type { IVideoPlayer } from '../../interfaces';
import type { StreamEntry } from '../../config/StreamConfig';
import { ensureCss, ensureScript } from '../../utils/ScriptLoader';
import { getVendorAssets } from '../../utils/AssetAliases';
import { IPlayerConfig } from '../../@types/byteplus-veplayer';
// Local minimal typings to avoid hard dependency on @byteplus/veplayer at build time
type VePlayerInnerInstance = {
  play?: () => Promise<void> | void;
  pause?: () => Promise<void> | void;
  muted?: boolean;
  volume?: number;
  video?: HTMLVideoElement;
  on?: (event: string, handler: (...args: any[]) => void) => void;
};
type VePlayerLike = {
  getPlayerInstance?: () => VePlayerInnerInstance | undefined;
  switchURL?: (url: string) => Promise<void> | void;
  destroy?: () => Promise<void> | void;
  on?: (event: string, handler: (...args: any[]) => void) => void;
};
type VePlayerCtorLike = new (config: any) => VePlayerLike;

declare global { interface Window { VePlayer?: VePlayerCtorLike | any; } }

function parseSourceConfig(sourceConfig: string): string | undefined {
  try { const maybe = JSON.parse(sourceConfig); if (maybe && typeof maybe.src === 'string') return maybe.src; } catch {}
  return sourceConfig || undefined;
}

function shouldUseSoftwareDecode(ua: string = navigator.userAgent): boolean {
  const isIOS = /iPhone|iPad|iPod|iOS/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  const isUCBrowser = /UCBrowser|UCWEB/i.test(ua);
  const isQQBrowser = /MQQBrowser|QQBrowser/i.test(ua);
  if (isIOS) return true;
  if (isAndroid && (isUCBrowser || isQQBrowser)) return true;
  return false;
}

export class ByteplusPlayer extends BaseVideoPlayer implements IVideoPlayer {
  private vp: VePlayerLike | null = null;
  private lastUrl: string | undefined;
  private scriptPath: string;
  private cssPath: string;
  private lastPreviewUrl: string | null = null;
  private errorObserver: MutationObserver | null = null;
  private retryAttempts = 0;
  private readonly maxRetryAttempts = 2;

  constructor(
    container?: HTMLDivElement | null,
    scriptPath?: string,
    cssPath?: string,
    assetsOverride?: { script?: string; css?: string }
  ) {
    super(container);
    const assets = getVendorAssets('byteplus');
    const over = assetsOverride || {};
    this.scriptPath = over.script || scriptPath || assets.script;
    this.cssPath = over.css || cssPath || assets.css || '/assets/p/vp.css';
  }

  // Overloads to satisfy IVideoPlayer while allowing URL/string usage
  async initPlayer(source: StreamEntry): Promise<void>;
  async initPlayer(source: string): Promise<void>;
  async initPlayer(source: any): Promise<void> {
    await ensureCss(this.cssPath);
    await ensureScript(this.scriptPath);
    this.retryAttempts = 0;

    const container = this.getContainer();
    if (!container) throw new Error('ByteplusPlayer requires a container element');
    if (!container.id) container.id = `vp_${Math.random().toString(36).slice(2)}`;

    const url = typeof source === 'string' ? parseSourceConfig(source) : (typeof source?.src === 'string' ? source.src : undefined);
    this.lastUrl = url;
    const useSoftwareDecode: boolean = shouldUseSoftwareDecode();

    if (!this.vp) {
      // Minimal live FLV config
      const cfg: IPlayerConfig = {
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
        isMobile: false,
        closeVideoClick: true,
        closeVideoDblclick: true,
        videoFillMode: 'cover',
        fullscreen: {
          disable: true
        },
        videoAttributes: {
          controls: false
        },
        marginControls: false,
        useSoftwareDecode: useSoftwareDecode
      };
      const Ctor = window.VePlayer!;
      this.vp = new Ctor(cfg);
      this.attachVePlayerEvents();
      // Overlay suppression is centralized in BaseVideoPlayer
      this.getOverlayRoot();
    } else if (url) {
      try { await this.vp.switchURL(url); } catch {}
    }

    await super.initPlayer(source as any);
  }

  async play(): Promise<void> { if (this.vp) { try { await this.vp.getPlayerInstance()?.play(); } catch {} } await super.play(); }
  async pause(): Promise<void> { if (this.vp) { try { this.vp.getPlayerInstance()?.pause(); } catch {} } await super.pause(); }
  async stop(): Promise<void> {
    if (this.vp) { try { const p = this.vp.getPlayerInstance?.(); p?.pause?.(); if (p?.video) p.video.currentTime = 0; } catch {} }
    await super.stop();
  }

  setMuted(flag: boolean): void { if (this.vp) { try { const p = this.vp.getPlayerInstance?.(); if (p) p.muted = !!flag; } catch {} } super.setMuted(flag); }
  getMuted(): boolean | undefined { try { const p = this.vp?.getPlayerInstance?.(); if (p) return !!p.muted; } catch {} return super.getMuted(); }
  getVolume(): number { try { const p = this.vp?.getPlayerInstance?.(); if (p && typeof p.volume === 'number') return p.volume; } catch {} return super.getVolume(); }
  setVolume(value: number): void { try { const p = this.vp?.getPlayerInstance?.(); if (p) p.volume = Math.max(0, Math.min(1, value)); } catch {} super.setVolume(value); }

  // setVid removed; use initPlayer with new source or engine-specific APIs

  async selectStream(index: any): Promise<void> { await super.selectStream(index); }
  async setResolution(index: any): Promise<void> { await super.setResolution(index); }

  async destroyAll(): Promise<void> {
    if (this.errorObserver) { try { this.errorObserver.disconnect(); } catch {} this.errorObserver = null; }
    if (this.vp) { try { await this.vp.destroy(); } catch {} this.vp = null; }
    await super.destroyAll();
  }

  // Capture preview image URL so we can restore it when BytePlus shows an error UI
  setPreviewImage(url: string | null): void { if (url) this.lastPreviewUrl = url; super.setPreviewImage(url); }

  private attachVePlayerEvents() {
    const inst = this.vp?.getPlayerInstance?.() ?? this.vp;
    const on = (this.vp?.on?.bind(this.vp)) || (inst?.on?.bind(inst));
    if (!on) return;
    const errorHandler = (err?: any) => this.onVendorError(err);
    const events = ['error', 'playerror', 'timeout', 'networkerror', 'NETWORK_ERROR', 'ERROR', 'stalled'];
    for (const evt of events) { try { on(evt, errorHandler); } catch {} }
    // When playback starts/becomes ready, ensure any masks are removed
    const readyHandler = () => { this.retryAttempts = 0; /* suppression handled by Base */ };
    const readyEvents = ['play', 'playing', 'canplay', 'canplaythrough', 'loadeddata'];
    for (const evt of readyEvents) { try { on(evt, readyHandler); } catch {} }
    // Also listen on the underlying HTMLVideoElement if exposed
    try {
      const p = this.vp?.getPlayerInstance?.();
      const v: HTMLVideoElement | undefined = p?.video;
      if (v) {
        const htmlVideoHandler = () => this.onVendorError();
        ['error', 'stalled', 'abort', 'emptied'].forEach((ev) => {
          try { v.addEventListener(ev as any, htmlVideoHandler, { once: false }); } catch {}
        });
      }
    } catch {}
  }

  private onVendorError(err?: any) {
    try { this.vp?.getPlayerInstance?.()?.pause?.(); } catch {}
    // Base handles overlay suppression; show our preview instead
    if (this.lastPreviewUrl) super.setPreviewImage(this.lastPreviewUrl);
    const container = this.getContainer(); if (!container) return;
    if (!this.errorObserver) { this.errorObserver = new MutationObserver(() => { /* suppression handled by Base */ }); try { this.errorObserver.observe(container, { childList: true, subtree: true }); } catch {} }
    if (this.retryAttempts < this.maxRetryAttempts) {
      this.retryAttempts++;
      const url = this.lastUrl;
      if (url && this.vp) {
        setTimeout(async () => { try { await this.vp.switchURL(url); try { await this.vp.getPlayerInstance?.()?.play?.(); } catch {} /* suppression handled by Base */ } catch {} }, 1000 * this.retryAttempts);
      }
    }
  }
  // BytePlus-specific DOM suppression moved to BaseVideoPlayer
}
