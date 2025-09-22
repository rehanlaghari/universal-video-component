/**
 * UniversalStreamPlayer
 *
 * Lightweight facade that presents a single, typed API over multiple HTML5
 * engines (BytePlus VePlayer, THEOplayer, NanoPlayer). It owns only a small
 * overlay layer (preview/spinner/unmute) and delegates playback to a chosen
 * engine adapter.
 *
 * Responsibilities
 * - Initialize and switch engines based on `StreamEntry`.
 * - Normalize core controls (play/pause/stop, mute/volume, zoom).
 * - Emit a unified event stream (status, telemetry, errors).
 * - Measure first‑frame latency and emit `perf:first-frame` (ms).
 * - Provide a QoE sampler that periodically emits `qoe:bucket`.
 * - Centrally manage spinner/preview timing: spinner shows near play() and is
 *   hidden on first painted frame; preview fades out (1s) and is then removed.
 */
import { BaseVideoPlayer } from '../BaseVideoPlayer';
import type { IVideoPlayer, UnmuteOverlayOptions, PlayerEvent, UniversalPlayerOptions } from '../interfaces';
import type { EngineAdapter } from '../internal/EngineAdapter';
import { ByteplusPlayer } from '../internal/engines/ByteplusPlayer';
import { NanoStreamPlayer } from '../internal/engines/NanoStreamPlayer';
import { TheoPlayer } from '../internal/engines/TheoPlayer';
import type { Engine, PlayersConfig, StreamConfig, StreamEntry, TheoPlayerGlobalConfig } from '../config/StreamConfig';
import { StreamConfigHelper } from '../config/StreamConfig';
import { setGlobalAssets } from '../utils/AssetAliases';
import { trackFirstFrame, FirstFrameHandle } from '../utils/perf';
import { QoETracker } from '../utils/qoe';
import { canAutoplayWithAudio, isLikelyMobile } from '../utils/autoplay';

export class UniversalStreamPlayer extends BaseVideoPlayer implements IVideoPlayer {
  private inner: EngineAdapter | null = null;
  private engine: Engine | null = null;
  private playersCfg: PlayersConfig | undefined;
  private helper: StreamConfigHelper;
  private firstFrameHandle: FirstFrameHandle | null = null;
  private lastFirstFrameMs: number | null = null;
  private initPromise: Promise<void> | null = null;
  private initSeq = 0;
  private qoe: QoETracker | null = null;
  private qoeStarted: boolean = false;
  private visHandler: any = null;
  private autoplayAudioAllowed: boolean | null = null;
  private autoplayCheckPromise: Promise<boolean> | null = null;
  private spinnerDebounceTimer: number | null = null;
  private offInner: (() => void) | null = null;

  // Cache UI state until a concrete player exists
  private pendingPreview: string | null = null;
  private pendingSpinnerEl: HTMLDivElement | null = null;
  private pendingUnmute: UnmuteOverlayOptions | null = null;
  private startMutedPref: boolean | null = null;

  /**
   * Create a new universal player.
   * @param container Optional root element to mount the engine(s). If omitted,
   *                  BaseVideoPlayer creates one on first use.
   * @param players   Optional per‑engine configuration (e.g. THEO license).
   * @param options   Optional facade options (unmute overlay, initial mute).
   */
  constructor(container?: HTMLDivElement | null, players?: PlayersConfig, options?: UniversalPlayerOptions) {
    super(container);
    this.playersCfg = players;
    this.helper = new StreamConfigHelper();
    if (options) {
      if (options.unmuteOverlay !== undefined) {
        this.pendingUnmute = options.unmuteOverlay === false ? null : options.unmuteOverlay ?? null;
      }
      if (typeof options.startMuted === 'boolean') {
        this.startMutedPref = options.startMuted;
      }
    }
    // Prime autoplay capability check early; result is cached and re-emitted later
    try { this.ensureAutoplayCheck(); } catch { }
    // Visibility-aware pausing of QoE and engine-level samplers
    this.setupVisibilityHandler();
  }

  // Set global vendor asset aliases once to affect all future instances
  /** Set global asset aliases for engine SDKs (see AssetAliases). */
  static setGlobalAssets(map: Parameters<typeof setGlobalAssets>[0]) {
    setGlobalAssets(map);
  }

  /** Initialize for a stream entry; tears down any previous engine cleanly. */
  async initPlayer(source: StreamEntry): Promise<void> {
    const mySeq = ++this.initSeq;
    this.emitStatus('initializing', { engine: source.engine, streamId: source.streamId });
    const run = async () => {
      const targetEngine = source.engine;
      const container = this.getContainer();
      if (!container) throw new Error('UniversalStreamPlayer requires a container element');

      // Always destroy any previous engine before (re)initializing to ensure a clean state
      this.firstFrameHandle?.cancel();
      this.firstFrameHandle = null;
      await this.inner?.destroyAll();
      this.inner = null;
      // Prune any leftover vendor DOM (extra <video> etc.) while keeping our overlay
      try {
        const containerEl = this.getContainer();
        if (containerEl) {
          const keep = containerEl.querySelector('.uvc-player-overlay');
          Array.from(containerEl.children).forEach((node) => {
            if (node === keep) return;
            try { containerEl.removeChild(node); } catch { }
          });
        }
      } catch { }
      this.engine = targetEngine;
      if (targetEngine === 'nano') {
        // Use asset alias resolution (window.UVC_ASSETS) to locate SDK
        this.inner = new NanoStreamPlayer(container);
      } else if (targetEngine === 'byteplus') {
        // Use asset alias resolution; do not hardcode '/js/veplayer'
        this.inner = new ByteplusPlayer(container);
      } else if (targetEngine === 'theo') {
        const theoCfg: TheoPlayerGlobalConfig | undefined = this.playersCfg?.theoPlayer as any;
        const license = theoCfg?.license || '';
        // Library location used by some integrations; script path is resolved via alias mapping
        const libraryLocation = theoCfg?.libraryLocation || '';
        this.inner = new TheoPlayer(container, license, libraryLocation);
      } else {
        throw new Error(`Unsupported engine: ${targetEngine}`);
      }

      // Wire through overlay and mute states; re-show preview on reinit if set
      if (this.pendingPreview !== null) this.inner?.setPreviewImage(this.pendingPreview);
      this.inner?.setSpinner(this.pendingSpinnerEl);
      if (this.pendingUnmute !== null) this.inner?.setUnmuteOverlay(this.pendingUnmute);
      if (this.startMutedPref === true) {
        try { this.inner?.setMuted(true); } catch { }
      }
      // Single inner subscription: forward and bridge early first-frame
      try { (this as any).offInner?.(); } catch { }
      this.offInner = this.inner?.subscribe((ev: any) => {
        try { this.emitEvent(ev); } catch { }
        try {
          const isFirstFrameTelemetry = ev && ev.kind === 'telemetry' && (ev.type === 'engine:playing' || ev.type === 'perf:first-frame');
          const isReadyStatus = ev && ev.kind === 'status' && (ev.status === 'playing' || ev.status === 'ready');
          if (isFirstFrameTelemetry && isReadyStatus) this.firstFrameHandle?.succeed?.();
        } catch { }
        if (ev && ev.kind === 'error') { try { this.qoe?.recordError(ev.code || 'unknown'); } catch { } }
      });
      // Kick off an autoplay-with-audio capability check once; emit telemetry for UI
      this.ensureAutoplayCheck();

      // Build per-engine init payloads
      if (targetEngine === 'nano') {
        const cfg: StreamConfig = { players: this.playersCfg, streams: [] } as any;
        const setup = this.helper.buildNanoConfig(cfg, source);
        await (this.inner as any)!.initPlayer(JSON.stringify(setup));
      } else if (targetEngine === 'byteplus') {
        const flv = this.helper.expandByteplusFlv(source);
        if (!flv) throw new Error('No FLV URL for BytePlus');
        await (this.inner as any)!.initPlayer(flv);
      } else if (targetEngine === 'theo') {
        const anyHelper: any = this.helper as any;
        const src = typeof anyHelper.getTheoSource === 'function' ? anyHelper.getTheoSource(source) : {};
        const payload = (src.sources ? src : (src.src ? { src: src.src, type: src.type } : {}));
        await (this.inner as any)!.initPlayer(JSON.stringify(payload));
      }

      // Mark facade as ready
      await super.initPlayer(source);
      // Update QoE metadata for buckets (IDs are not tracked in qoe.ts)
      try { this.qoe?.setMeta({ player_version: '2.0.0' }); } catch { }
    };
    // Serialize inits; record promise and wait
    const p = run();
    this.initPromise = p.finally(() => { if (this.initSeq === mySeq) this.initPromise = null; });
    await this.initPromise;
  }

  // Delegates
  /** Ensure any prior init is settled. */
  private async awaitInitIfAny() { if (this.initPromise) { try { await this.initPromise; } catch { } } }
  // Prepare QoE + first-frame measurement. If reset=true, cancels any in-flight
  // measurement; otherwise leaves an existing handle running.
  private primePlaybackStart(reset: boolean) {
    const c = this.getContainer();
    if (!c) return;
    if (!this.qoe) this.qoe = new QoETracker(c, (bucket) => this.emitTelemetry('qoe:bucket', bucket));
    else { try { this.qoe.rebindContainer(c); } catch { } }
    if (!this.qoeStarted) { try { this.qoe.start(); this.qoeStarted = true; } catch { } }
    if (reset) this.firstFrameHandle?.cancel();
    if (!reset && this.firstFrameHandle) return; // keep existing handle
    // Debounce spinner to avoid flicker on ultra-fast starts
    this.showSpinnerDebounced(120);
    this.firstFrameHandle = trackFirstFrame(c, 15000);
    this.firstFrameHandle.promise.then((r) => {
      if (r.status === 'success') this.lastFirstFrameMs = r.elapsed;
      // Emit duration (ms) directly for easier consumption; null on non-success
      this.emitTelemetry('perf:first-frame', r.status === 'success' ? r.elapsed : null);
      // Only dismiss spinner when the first frame is actually on screen.
      if (r.status === 'success') this.hideSpinnerAndClearDebounce(true);
      else this.hideSpinnerAndClearDebounce(false);
    });
    this.firstFrameHandle.start();
  }
  /** Start playback; primes first‑frame tracking and QoE sampling. */
  async play(): Promise<void> {
    await this.awaitInitIfAny();
    this.primePlaybackStart(true);
    await this.inner?.play();
    await super.play();
  }
  private ensureAutoplayCheck() {
    if (this.autoplayCheckPromise) return this.autoplayCheckPromise;
    this.autoplayCheckPromise = canAutoplayWithAudio()
      .then((allowed) => {
        this.autoplayAudioAllowed = !!allowed;
        try { this.emitTelemetry('autoplay:audio-capable' as any, { allowed: !!allowed }); } catch { }
        return !!allowed;
      })
      .catch(() => false);
    return this.autoplayCheckPromise;
  }
  /**
   * Smart autoplay helper for mobile.
   * - preferAudio=true: try unmuted autoplay, otherwise fall back to muted.
   * - preferAudio=false: always start muted, no overlay.
   * First‑frame tracking is primed in both branches to keep the chip updated.
   */
  async smartPlay(preferAudio: boolean = true): Promise<void> {
    await this.awaitInitIfAny?.();
    const mobile = isLikelyMobile();
    if (!mobile) {
      // Desktop: honor preference directly
      try { this.setMuted(!preferAudio); } catch { }
      // Prime measurement before direct engine call to keep handle across retries
      this.primePlaybackStart(false);
      await this.inner?.play();
      await super.play();
      return;
    }
    if (preferAudio) {
      const ok = (this.autoplayAudioAllowed != null) ? this.autoplayAudioAllowed : await this.ensureAutoplayCheck();
      if (ok) {
        try { this.setMuted(false); } catch { }
        // Attempt unmuted autoplay; if blocked (e.g. some engines/browsers), fall back to muted path
        try {
          this.primePlaybackStart(false);
          await this.inner?.play();
          await super.play();
          // Verify effective mute state post-play; if still muted, surface unmute overlay once
          setTimeout(() => {
            try {
              const eff = this.getMuted();
              if (eff) {
                if (this.getUnmuteOverlay?.() == null) this.setUnmuteOverlay?.({ position: 'center' });
              }
            } catch { }
          }, 0);
          return;
        }
        catch {
          try { this.setMuted(true); } catch { }
          // Always (re)apply overlay to ensure it's visible
          this.setUnmuteOverlay?.({ position: 'center' });
          try {
            this.primePlaybackStart(false);
            await this.inner?.play();
            await super.play();
            return;
          } catch { }
        }
      } else {
        try { this.setMuted(true); } catch { }
        // Always (re)apply overlay so the user sees the unmute button
        this.setUnmuteOverlay?.({ position: 'center' });
        this.primePlaybackStart(false);
        await this.inner?.play();
        await super.play();
        return;
      }
    }
    // preferAudio=false → always muted and no overlay
    try { this.setMuted(true); } catch { }
    this.setUnmuteOverlay?.(null);
    this.primePlaybackStart(false);
    await this.inner?.play();
    await super.play();
  }
  /** Pause playback; QoE aggregation continues across pauses. */
  async pause(): Promise<void> { await this.awaitInitIfAny(); await this.inner?.pause(); await super.pause(); }
  async stop(): Promise<void> {
    await this.awaitInitIfAny();
    await this.inner?.stop();
    // Keep QoE tracker alive across stops so aggregation continues
    await super.stop();
  }
  /** Mirror mute state to the active engine and facade. */
  setMuted(f: boolean): void { this.inner?.setMuted(f); super.setMuted(f); }
  getMuted(): boolean | undefined { return this.inner?.getMuted() ?? super.getMuted(); }
  // setVid removed; facade exposes initPlayer per engine
  /** Convenience zoom helpers forwarded to engine when supported. */
  zoomIn(a: number): void { this.inner?.zoomIn(a); super.zoomIn(a); }
  zoomOut(a: number): void { this.inner?.zoomOut(a); super.zoomOut(a); }
  resetZoom(): void { this.inner?.resetZoom(); super.resetZoom(); }
  /** Provide/override a preview image layer managed by the facade. */
  setPreviewImage(url: string | null): void { this.pendingPreview = url; this.inner?.setPreviewImage(url); super.setPreviewImage(url); }
  /** Provide an app‑owned spinner element; the facade attaches and toggles it. */
  setSpinner(el: HTMLDivElement | null): void { this.pendingSpinnerEl = el; this.inner?.setSpinner(el); super.setSpinner(el); }
  getSpinner(): HTMLDivElement | null { return this.inner?.getSpinner() ?? super.getSpinner(); }
  showSpinner(): void { this.inner?.showSpinner(); super.showSpinner(); }
  hideSpinner(): void { this.inner?.hideSpinner(); super.hideSpinner(); }
  /** Configure a tap‑to‑unmute overlay rendered by the facade. */
  setUnmuteOverlay(o: UnmuteOverlayOptions | null): void { this.pendingUnmute = o; this.inner?.setUnmuteOverlay(o); super.setUnmuteOverlay(o); }
  getContainer(): HTMLDivElement | null { return this.inner?.getContainer() ?? super.getContainer(); }
  getOverlayRoot(): HTMLDivElement | null { return this.inner?.getOverlayRoot() ?? super.getOverlayRoot(); }

  /** Subscribe to unified events; returns an off() function. */
  subscribe(eventFn: (event: PlayerEvent) => void): () => void {
    // Set on facade and propagate to inner if present
    const offBase = super.subscribe(eventFn);
    const fanout = (ev: PlayerEvent) => {
      // First, emit to external listeners
      try { eventFn(ev); } catch { }
      // Then, tap into errors for QoE fatal counts
      if (ev && ev.kind === 'error') {
        try { this.qoe?.recordError(ev.code || 'unknown'); } catch { }
      }
    };
    const offInner = this.inner?.subscribe(fanout);
    // Immediately inform new subscribers of cached autoplay capability (if known)
    if (this.autoplayAudioAllowed != null) {
      try { eventFn({ kind: 'telemetry', type: 'autoplay:audio-capable', data: { allowed: !!this.autoplayAudioAllowed } } as any); } catch { }
    }
    return () => { try { offBase?.(); } catch { } try { offInner?.(); } catch { } };
  }

  /** Destroy both the active engine and facade DOM state. */
  async destroyAll(): Promise<void> {
    this.firstFrameHandle?.cancel();
    this.firstFrameHandle = null;
    // Keep QoE tracker alive across destroy; it will rebind on next play
    try { this.offInner?.(); } catch { }
    this.offInner = null;
    await this.inner?.destroyAll();
    this.inner = null;
    this.engine = null;
    this.teardownVisibilityHandler();
    await super.destroyAll();
  }

  // ---- Visibility & spinner helpers ----
  private setupVisibilityHandler() {
    try {
      this.teardownVisibilityHandler();
      this.visHandler = () => {
        const hidden = document.visibilityState === 'hidden';
        try { if (hidden) this.qoe?.pause?.(); else this.qoe?.resume?.(); } catch { }
        try { (this.inner as any)?.onVisibilityChanged?.(hidden); } catch { }
      };
      document.addEventListener('visibilitychange', this.visHandler, { passive: true });
    } catch { }
  }
  private teardownVisibilityHandler() {
    if (this.visHandler) {
      try { document.removeEventListener('visibilitychange', this.visHandler); } catch { }
      this.visHandler = null;
    }
  }
  private showSpinnerDebounced(delayMs: number) {
    try {
      // For THEOplayer, show spinner immediately to avoid being hidden by early 'loadeddata'
      if (this.engine === 'theo') {
        try { this.showSpinner(); } catch { }
        return;
      }
      if (this.spinnerDebounceTimer != null) { window.clearTimeout(this.spinnerDebounceTimer); this.spinnerDebounceTimer = null; }
      this.spinnerDebounceTimer = window.setTimeout(() => {
        try { this.showSpinner(); } catch { }
        this.spinnerDebounceTimer = null;
      }, Math.max(0, delayMs)) as unknown as number;
    } catch { }
  }
  private hideSpinnerAndClearDebounce(clearPreview: boolean) {
    if (this.spinnerDebounceTimer != null) {
      try { window.clearTimeout(this.spinnerDebounceTimer); } catch { }
      this.spinnerDebounceTimer = null;
    }
    try { this.hideSpinner(); } catch { }
    if (clearPreview) {
      try { this.setPreviewImage(null); } catch { }
    }
  }

  // Destroy only the internal engine and keep facade state/QoE alive
  /** Destroy only the active engine; keeps facade state ready for re‑init. */
  async destroyInner(): Promise<void> {
    try { await this.inner?.destroyAll(); } catch { }
    this.inner = null;
    this.engine = null;
  }

  // Typed getter for the last measured first-frame latency in milliseconds
  /** Return the last measured first‑frame latency in ms, if any. */
  getLastFirstFrameMs(): number | null {
    return this.lastFirstFrameMs;
  }
}
