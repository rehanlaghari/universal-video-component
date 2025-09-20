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
  try {
    const isIOS = /iPhone|iPad|iPod|iOS/i.test(ua);
    if (isIOS) return true; // FLV hardware path unreliable on iOS
    const isQQBrowser = /MQQBrowser|QQBrowser/i.test(ua);
    if (isQQBrowser) return true;

    const hasMSE = typeof (window as any).MediaSource !== 'undefined';
    if (!hasMSE) return true;
    const testVideo = document.createElement('video');
    const h264 = testVideo.canPlayType('video/mp4; codecs="avc1.42E01E"') || testVideo.canPlayType('video/avc');
    // If browser can decode H.264 and has MSE, prefer hardware (soft=false)
    if (h264) return false;

    const isAndroid = /Android/i.test(ua);
    const isUCBrowser = /UCBrowser|UCWEB/i.test(ua);
    if (isAndroid && isUCBrowser) return true;
    return false;
  } catch {
    return true;
  }
}

export class ByteplusPlayer extends BaseVideoPlayer implements IVideoPlayer {
  private vp: VePlayerLike | null = null;
  private lastUrl: string | undefined;
  private scriptPath: string;
  private cssPath: string;
  // Cache computed plugin base to avoid repeated URL parsing
  private pluginBasePath: string | null = null;
  private lastPreviewUrl: string | null = null;
  private errorObserver: MutationObserver | null = null;
  private retryAttempts = 0;
  private readonly maxRetryAttempts = 2;
  private softDecoding = false;
  private fpsTimer: number | null = null;
  private lastFpsWall = 0;
  private lastTotalFrames: number | null = null;
  private frameCountSinceLast = 0;
  private rvfcHandle: number | null = null;
  private softFallbackTried = false;
  private eventsAttached = false;
  private htmlVideoEventsBound = false;
  private htmlVideoRetryTimer: number | null = null;
  private initPromise: Promise<void> | null = null;
  private initSeq = 0;
  private visHandlerBound: any = null;

  private buildConfig(url: string | undefined, useSoftDecoding: boolean): IPlayerConfig {
    const container = this.getContainer();
    if (!container) throw new Error('ByteplusPlayer requires a container element');
    // Build plugin URLs relative to the actual vendor script path, so they work under
    // subpaths (e.g., demo builds). Cached after first computation.
    const computePluginBase = () => {
      if (this.pluginBasePath) return this.pluginBasePath;
      try {
        const script = this.scriptPath || getVendorAssets('byteplus').script;
        const abs = new URL(script, document.baseURI);
        const path = abs.pathname;
        const baseDir = path.slice(0, Math.max(0, path.lastIndexOf('/')));
        // If script lives in /.../veplayer/, plugins are in /.../veplayer/plugin
        // If script lives in /assets/p/, plugins are in /assets/p/veplayer/plugin
        const elts = baseDir.split('/').filter(Boolean);
        const last = elts[elts.length - 1] || '';
        const base = last === 'veplayer' ? `${baseDir}/plugin` : `${baseDir}/veplayer/plugin`;
        const full = new URL(base, abs.origin);
        this.pluginBasePath = full.pathname.replace(/\/$/, '');
      } catch {
        this.pluginBasePath = '/assets/p/veplayer/plugin';
      }
      return this.pluginBasePath!;
    };
    const pluginBase = computePluginBase();
    const umdUrlMap = {
      XGVideo: `${pluginBase}/XGVideo.js`,
      flv: `${pluginBase}/flv.js`,
    } as Record<string, string>;
    // Force plugin base path to our self-hosted location so CDN is not used
    const pluginPublicPath = pluginBase;

    return {
      id: container.id,
      root: container as any,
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
      fullscreen: { disable: true },
      videoAttributes: { controls: false },
      // Ensure inline playback attributes for iOS/Safari variants
      // These are applied on the underlying <video> element by the SDK
      videoConfig: { attributes: { playsinline: true, 'webkit-playsinline': true, 'x5-playsinline': true } } as any,
      marginControls: false,
      useSoftDecoding,
      umdUrlMap,
      pluginPublicPath,
    } as IPlayerConfig;
  }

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
    // Precompute plugin base once if possible
    try {
      const abs = new URL(this.scriptPath, document.baseURI);
      const path = abs.pathname;
      const baseDir = path.slice(0, Math.max(0, path.lastIndexOf('/')));
      const elts = baseDir.split('/').filter(Boolean);
      const last = elts[elts.length - 1] || '';
      const base = last === 'veplayer' ? `${baseDir}/plugin` : `${baseDir}/veplayer/plugin`;
      const full = new URL(base, abs.origin);
      this.pluginBasePath = full.pathname.replace(/\/$/, '');
    } catch { this.pluginBasePath = null; }
  }

  // Overloads to satisfy IVideoPlayer while allowing URL/string usage
  async initPlayer(source: StreamEntry): Promise<void>;
  async initPlayer(source: string): Promise<void>;
  async initPlayer(source: any): Promise<void> {
    const mySeq = ++this.initSeq;
    const run = async () => {
      await ensureCss(this.cssPath);
      await ensureScript(this.scriptPath);
      this.retryAttempts = 0;
      this.softFallbackTried = false;

      const container = this.getContainer();
      if (!container) throw new Error('ByteplusPlayer requires a container element');
      if (!container.id) container.id = `vp_${Math.random().toString(36).slice(2)}`;

      const url = typeof source === 'string' ? parseSourceConfig(source) : (typeof source?.src === 'string' ? source.src : undefined);
      this.lastUrl = url;
      const desiredSoft: boolean = shouldUseSoftwareDecode();

      if (!this.vp) {
        const cfg: IPlayerConfig = this.buildConfig(url, desiredSoft);
        const Ctor = window.VePlayer!;
        await this.safeClearVendorDom();
        this.vp = new Ctor(cfg);
        this.softDecoding = !!cfg.useSoftDecoding;
        this.attachVePlayerEvents();
        this.getOverlayRoot();
        try { this.emitTelemetry('byteplus:soft-decoding' as any, { enabled: !!cfg.useSoftDecoding }); } catch {}
      } else {
        // Reconfigure if soft/hard path changed between inits; otherwise just switch URL
        if (this.softDecoding !== desiredSoft) {
          if (desiredSoft) await this.fallbackToSoft(); else await this.fallbackToHardware();
        }
        if (url) { try { await this.vp.switchURL(url); } catch {} }
      }

      await super.initPlayer(source as any);
    };
    const p = run();
    this.initPromise = p.finally(() => { if (this.initSeq === mySeq) this.initPromise = null; });
    await this.initPromise;
  }

  private async awaitInitIfAny() { if (this.initPromise) { try { await this.initPromise; } catch {} } }
  async play(): Promise<void> {
    await this.awaitInitIfAny();
    if (this.vp) {
      try {
        const p = this.vp.getPlayerInstance?.();
        const v: HTMLVideoElement | undefined = p?.video;
        // If the element is ended or not reasonably ready, nudge by switching URL
        if (this.lastUrl && v && (v.ended || v.readyState < HTMLMediaElement.HAVE_CURRENT_DATA)) {
          try { await this.vp.switchURL(this.lastUrl); } catch {}
        }
        await p?.play?.();
      } catch {}
      try { if (this.softDecoding) this.startFpsSampler(); } catch {}
      // Attach visibility handler to pause/resume FPS sampling
      if (!this.visHandlerBound) {
        this.visHandlerBound = () => {
          try {
            const hidden = document.visibilityState === 'hidden';
            if (hidden) this.stopFpsSampler();
            else if (this.softDecoding) this.startFpsSampler();
          } catch {}
        };
        try { document.addEventListener('visibilitychange', this.visHandlerBound, { passive: true }); } catch {}
      }
    }
    await super.play();
  }
  async pause(): Promise<void> {
    await this.awaitInitIfAny();
    if (this.vp) { try { this.vp.getPlayerInstance()?.pause(); } catch {} }
    try { this.stopFpsSampler(); } catch {}
    await super.pause();
  }
  async stop(): Promise<void> {
    await this.awaitInitIfAny();
    if (this.vp) { try { const p = this.vp.getPlayerInstance?.(); p?.pause?.(); /* for live FLV, avoid resetting currentTime */ } catch {} }
    try { this.stopFpsSampler(); } catch {}
    await super.stop();
  }

  setMuted(flag: boolean): void { if (this.vp) { try { const p = this.vp.getPlayerInstance?.(); if (p) p.muted = !!flag; } catch {} } super.setMuted(flag); }
  getMuted(): boolean | undefined { try { const p = this.vp?.getPlayerInstance?.(); if (p) return !!p.muted; } catch {} return super.getMuted(); }
  getVolume(): number { try { const p = this.vp?.getPlayerInstance?.(); if (p && typeof p.volume === 'number') return p.volume; } catch {} return super.getVolume(); }
  setVolume(value: number): void { try { const p = this.vp?.getPlayerInstance?.(); if (p) p.volume = Math.max(0, Math.min(1, value)); } catch {} super.setVolume(value); }

  // setVid removed; use initPlayer with new source or engine-specific APIs

  async destroyAll(): Promise<void> {
    if (this.errorObserver) { try { this.errorObserver.disconnect(); } catch {} this.errorObserver = null; }
    const container = this.getContainer();
    try { this.stopFpsSampler(); } catch {}
    if (this.vp) {
      try {
        // Attempt to pause and detach the media element thoroughly
        const p = this.vp.getPlayerInstance?.();
        const v: HTMLVideoElement | undefined = p?.video;
        try { p?.pause?.(); } catch {}
        if (v) {
          try { v.pause?.(); } catch {}
          try { (v as any).srcObject = null; } catch {}
          try { v.removeAttribute('src'); } catch {}
          try { v.load?.(); } catch {}
        }
      } catch {}
      try { await this.vp.destroy?.(); } catch {}
      this.vp = null;
    }
    await this.safeClearVendorDom();
    this.eventsAttached = false;
    this.htmlVideoEventsBound = false;
    if (this.htmlVideoRetryTimer != null) { try { window.clearTimeout(this.htmlVideoRetryTimer); } catch {} this.htmlVideoRetryTimer = null; }
    if (this.visHandlerBound) { try { document.removeEventListener('visibilitychange', this.visHandlerBound); } catch {} this.visHandlerBound = null; }
    await super.destroyAll();
  }

  // External visibility hook used by the facade (optional)
  onVisibilityChanged(hidden: boolean) {
    try {
      if (hidden) this.stopFpsSampler();
      else if (this.softDecoding) this.startFpsSampler();
    } catch {}
  }

  private async safeClearVendorDom(): Promise<void> {
    const container = this.getContainer();
    if (!container) return;
    // Yield to allow vendor to detach listeners before DOM removal
    await new Promise((r) => setTimeout(r, 0));
    try {
      const keep = new Set<HTMLElement>();
      try {
        const overlay = (this as any).getOverlayRoot?.() as HTMLElement | null;
        if (overlay) keep.add(overlay);
      } catch {}
      const nodes = Array.from(container.children);
      for (const node of nodes) {
        if (!(node instanceof HTMLElement)) continue;
        if (keep.has(node)) continue;
        if (node.classList?.contains('uvc-player-overlay')) continue;
        try { container.removeChild(node); } catch {}
      }
    } catch {}
  }

  // Capture preview image URL so we can restore it when BytePlus shows an error UI
  setPreviewImage(url: string | null): void { if (url) this.lastPreviewUrl = url; super.setPreviewImage(url); }

  private startFpsSampler() {
    if (this.fpsTimer != null) return;
    const p = this.vp?.getPlayerInstance?.();
    const v: any = p?.video;
    if (!v) return;
    this.lastFpsWall = Date.now();
    this.frameCountSinceLast = 0;
    try {
      const q = v.getVideoPlaybackQuality?.();
      if (q && typeof q.totalVideoFrames === 'number') this.lastTotalFrames = (q.totalVideoFrames | 0);
    } catch { this.lastTotalFrames = null; }
    // Fallback: count frames via requestVideoFrameCallback if available
    const scheduleRvfc = () => {
      try {
        if (typeof v.requestVideoFrameCallback === 'function') {
          this.rvfcHandle = v.requestVideoFrameCallback((_now: number, _meta: any) => {
            this.frameCountSinceLast++;
            scheduleRvfc();
          });
        }
      } catch { this.rvfcHandle = null; }
    };
    scheduleRvfc();
    this.fpsTimer = window.setInterval(() => {
      const now = Date.now();
      const durMs = Math.max(200, now - this.lastFpsWall);
      const durSec = durMs / 1000;
      let usedRvfc = false;
      let deltaFrames = 0;
      try {
        const q = v.getVideoPlaybackQuality?.();
        const total = q && typeof q.totalVideoFrames === 'number' ? (q.totalVideoFrames | 0) : null;
        if (total != null && this.lastTotalFrames != null) {
          deltaFrames = Math.max(0, total - this.lastTotalFrames);
          this.lastTotalFrames = total;
        } else {
          usedRvfc = true;
          deltaFrames = this.frameCountSinceLast;
          this.frameCountSinceLast = 0;
        }
      } catch {
        usedRvfc = true;
        deltaFrames = this.frameCountSinceLast;
        this.frameCountSinceLast = 0;
      }
      const fps = deltaFrames / durSec;
      this.lastFpsWall = now;
      try { this.emitTelemetry('byteplus:fps' as any, { fps, windowMs: durMs, soft: this.softDecoding, method: usedRvfc ? 'rvfc' : 'quality' }); } catch {}
    }, 1000) as unknown as number;
  }

  private stopFpsSampler() {
    if (this.fpsTimer != null) { try { window.clearInterval(this.fpsTimer); } catch {} this.fpsTimer = null; }
    const p = this.vp?.getPlayerInstance?.();
    const v: any = p?.video;
    if (v && this.rvfcHandle != null && typeof v.cancelVideoFrameCallback === 'function') {
      try { v.cancelVideoFrameCallback(this.rvfcHandle); } catch {}
    }
    this.rvfcHandle = null;
    this.lastTotalFrames = null;
    this.frameCountSinceLast = 0;
  }

  private attachVePlayerEvents() {
    if (this.eventsAttached) return;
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

    // Telemetry for readiness milestones to aid first-frame and diagnostics
    try {
      on('PLAYER_CREATED_FINISH', () => { try { this.bindHtmlVideoEvents(); } catch {} });
    } catch {}
    try {
      on('loadeddata', () => {
        try { this.emitTelemetry('engine:loadeddata' as any, { at: (performance && performance.now) ? performance.now() : Date.now() }); } catch {}
      });
    } catch {}
    try {
      const signal = (name: string) => () => { try { this.emitTelemetry(('engine:' + name) as any, { at: (performance && performance.now) ? performance.now() : Date.now() }); } catch {} };
      on('canplay', signal('canplay'));
      on('play', signal('play'));
      on('playing', signal('playing'));
    } catch {}
    // Also listen on the underlying HTMLVideoElement (errors + ready milestones)
    this.bindHtmlVideoEvents();
    this.eventsAttached = true;
  }

  private bindHtmlVideoEvents() {
    try {
      if (this.htmlVideoEventsBound) return;
      const p = this.vp?.getPlayerInstance?.();
      const v: HTMLVideoElement | undefined = p?.video;
      if (!v) {
        // Retry shortly after player finishes creating DOM
        if (this.htmlVideoRetryTimer == null) {
          this.htmlVideoRetryTimer = window.setTimeout(() => {
            this.htmlVideoRetryTimer = null;
            this.bindHtmlVideoEvents();
          }, 120) as unknown as number;
        }
        return;
      }
      const opts = { once: false, passive: true } as AddEventListenerOptions;
      const onErr = () => this.onVendorError();
      ['error', 'stalled', 'abort', 'emptied'].forEach((ev) => {
        try { v.addEventListener(ev as any, onErr, opts); } catch {}
      });
      const ts = () => ((typeof performance !== 'undefined' && (performance as any).now) ? performance.now() : Date.now());
      const ready = () => { this.retryAttempts = 0; };
      const telem = (name: string) => () => { try { this.emitTelemetry(('engine:' + name) as any, { at: ts() }); } catch {} };
      [
        ['loadeddata', () => { ready(); telem('loadeddata')(); }],
        ['canplay',   () => { ready(); telem('canplay')(); }],
        ['play',      () => { ready(); telem('play')(); }],
        ['playing',   () => { ready(); telem('playing')(); }],
      ].forEach(([ev, fn]) => {
        try { v.addEventListener(ev as any, fn as any, opts); } catch {}
      });
      this.htmlVideoEventsBound = true;
    } catch {}
  }

  private async onVendorError(err?: any) {
    // Handle known soft-decoder unsupported errors by falling back to hardware path
    const isSoftUnsupported = !!(err && (err.errorCode === 5103 || /soft decode is not support/i.test(String(err.message||err.veErrorMessage||''))));
    if (isSoftUnsupported && this.softDecoding && !this.softFallbackTried) {
      this.softFallbackTried = true;
      try { await this.fallbackToHardware(); } catch {}
      return;
    }
    // If we started in hardware path and failed, try soft decoding once
    if (!this.softDecoding && !this.softFallbackTried) {
      this.softFallbackTried = true;
      try { await this.fallbackToSoft(); } catch {}
      return;
    }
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
  private async fallbackToHardware() {
    this.softDecoding = false;
    try { this.emitTelemetry('byteplus:soft-decoding' as any, { enabled: false }); } catch {}
    // Recreate player with useSoftDecoding=false
    try { await this.vp?.destroy?.(); } catch {}
    this.vp = null;
    await this.safeClearVendorDom();
    const Ctor = window.VePlayer!;
    const cfg = this.buildConfig(this.lastUrl, false);
    this.vp = new Ctor(cfg);
    this.eventsAttached = false;
    this.htmlVideoEventsBound = false;
    this.attachVePlayerEvents();
    this.getOverlayRoot();
  }

  private async fallbackToSoft() {
    this.softDecoding = true;
    try { this.emitTelemetry('byteplus:soft-decoding' as any, { enabled: true }); } catch {}
    try { await this.vp?.destroy?.(); } catch {}
    this.vp = null;
    await this.safeClearVendorDom();
    const Ctor = window.VePlayer!;
    const cfg = this.buildConfig(this.lastUrl, true);
    this.vp = new Ctor(cfg);
    this.eventsAttached = false;
    this.htmlVideoEventsBound = false;
    this.attachVePlayerEvents();
    this.getOverlayRoot();
    if (this.lastUrl) {
      try { await this.vp.switchURL(this.lastUrl); } catch {}
      try { await this.vp.getPlayerInstance?.()?.play?.(); } catch {}
    }
  }
  // BytePlus-specific DOM suppression moved to BaseVideoPlayer
}
