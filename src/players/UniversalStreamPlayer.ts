import { BaseVideoPlayer } from '../BaseVideoPlayer';
import type { IVideoPlayer, IVideoPlayerListener, UnmuteOverlayOptions } from '../interfaces';
import { ByteplusPlayer } from './ByteplusPlayer';
import { NanoStreamPlayer } from './NanoStreamPlayer';
import { TheoPlayer } from './TheoPlayer';
import type { Engine, StreamConfig, StreamEntry, TheoPlayerGlobalConfig } from '../config/StreamConfig';
import { StreamConfigHelper } from '../config/StreamConfig';
import { trackFirstFrame, FirstFrameHandle } from '../utils/perf';

type PlayersConfig = StreamConfig['players'];

export class UniversalStreamPlayer extends BaseVideoPlayer implements IVideoPlayer {
  private inner: IVideoPlayer | null = null;
  private engine: Engine | null = null;
  private playersCfg: PlayersConfig | undefined;
  private helper: StreamConfigHelper;
  private firstFrameHandle: FirstFrameHandle | null = null;
  private lastFirstFrameMs: number | null = null;

  // Cache UI state until a concrete player exists
  private pendingPreview: string | null = null;
  private pendingSpinnerEl: HTMLDivElement | null = null;
  private pendingUnmute: UnmuteOverlayOptions | null = null;

  constructor(container?: HTMLDivElement | null, players?: PlayersConfig) {
    super(container);
    this.playersCfg = players;
    this.helper = new StreamConfigHelper();
  }

  async initPlayer(source: StreamEntry): Promise<void> {
    const targetEngine = source.engine;
    const container = this.getContainer();
    if (!container) throw new Error('UniversalStreamPlayer requires a container element');

    // Switch engine if needed
    if (!this.inner || this.engine !== targetEngine) {
      // Stop any in-flight first-frame measurement tied to the old player
      this.firstFrameHandle?.cancel();
      this.firstFrameHandle = null;
      await this.inner?.destroyAll();
      this.inner = null;
      this.engine = targetEngine;
      if (targetEngine === 'nano') {
        const npc: any = (this.playersCfg as any)?.nanoPlayer || {};
        const script: string = npc.script || npc.scriptUrl || '/js/nanoplayer.5.min.js';
        this.inner = new NanoStreamPlayer(container, script);
      } else if (targetEngine === 'byteplus') {
        this.inner = new ByteplusPlayer(container, '/js/veplayer/index.min.js', '/js/veplayer/index.min.css');
      } else if (targetEngine === 'theo') {
        const theoCfg: TheoPlayerGlobalConfig | undefined = this.playersCfg?.theoPlayer as any;
        const license = theoCfg?.license || '';
        const libraryLocation = theoCfg?.libraryLocation || '/js/theoplayer/';
        const script = `${libraryLocation.replace(/\/$/, '')}/THEOplayer.chromeless.js`;
        this.inner = new TheoPlayer(container, license, libraryLocation, script, undefined);
      } else {
        throw new Error(`Unsupported engine: ${targetEngine}`);
      }

      // Wire through existing overlay states
      if (this.pendingPreview !== null) this.inner.setPreviewImage(this.pendingPreview);
      this.inner.setSpinner(this.pendingSpinnerEl);
      if (this.pendingUnmute) this.inner.setUnmuteOverlay(this.pendingUnmute);
      // Propagate event fn if one was set via BaseVideoPlayer
      this.inner.setPlayerCallbackEvents((type: string, payload: unknown) => {
        // Re-emit through facade's event channel
        (this as any).eventFn?.(type, payload);
      });
    }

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
  }

  // Delegates
  async play(): Promise<void> {
    const c = this.getContainer();
    if (c) {
      this.firstFrameHandle?.cancel();
      this.firstFrameHandle = trackFirstFrame(c, 15000);
      this.firstFrameHandle.promise.then((r) => {
        if (r.status === 'success') this.lastFirstFrameMs = r.elapsed;
        (this as any).eventFn?.('perf:first-frame', r);
      });
    }
    await this.inner?.play();
    await super.play();
  }
  async pause(): Promise<void> { await this.inner?.pause(); await super.pause(); }
  async stop(): Promise<void> { await this.inner?.stop(); await super.stop(); }
  setMuted(f: boolean): void { this.inner?.setMuted(f); super.setMuted(f); }
  getMuted(): boolean | undefined { return this.inner?.getMuted() ?? super.getMuted(); }
  async setVid(vid: string): Promise<void> { await this.inner?.setVid(vid); await super.setVid(vid); }
  async selectStream(i: any): Promise<void> { await this.inner?.selectStream(i); await super.selectStream(i); }
  async setResolution(i: any): Promise<void> { await this.inner?.setResolution(i); await super.setResolution(i); }
  zoomIn(a: number): void { this.inner?.zoomIn(a); super.zoomIn(a); }
  zoomOut(a: number): void { this.inner?.zoomOut(a); super.zoomOut(a); }
  resetZoom(): void { this.inner?.resetZoom(); super.resetZoom(); }
  setPreviewImage(url: string | null): void { this.pendingPreview = url; this.inner?.setPreviewImage(url); super.setPreviewImage(url); }
  setSpinner(el: HTMLDivElement | null): void { this.pendingSpinnerEl = el; this.inner?.setSpinner(el); super.setSpinner(el); }
  getSpinner(): HTMLDivElement | null { return this.inner?.getSpinner() ?? super.getSpinner(); }
  setUnmuteOverlay(o: UnmuteOverlayOptions | null): void { this.pendingUnmute = o; this.inner?.setUnmuteOverlay(o); super.setUnmuteOverlay(o); }
  getContainer(): HTMLDivElement | null { return this.inner?.getContainer() ?? super.getContainer(); }
  getOverlayRoot(): HTMLDivElement | null { return this.inner?.getOverlayRoot() ?? super.getOverlayRoot(); }

  setPlayerCallbackEvents(eventFn: any): void {
    // Set on facade and propagate to inner if present
    super.setPlayerCallbackEvents(eventFn);
    this.inner?.setPlayerCallbackEvents(eventFn);
  }

  setPlayerListeners(listener: IVideoPlayerListener): () => void {
    const offInner = this.inner?.setPlayerListeners(listener);
    const offBase = super.setPlayerListeners(listener);
    return () => { offInner?.(); offBase?.(); };
  }

  async destroyAll(): Promise<void> {
    this.firstFrameHandle?.cancel();
    this.firstFrameHandle = null;
    await this.inner?.destroyAll();
    this.inner = null;
    this.engine = null;
    await super.destroyAll();
  }

  // Typed getter for the last measured first-frame latency in milliseconds
  getLastFirstFrameMs(): number | null {
    return this.lastFirstFrameMs;
  }
}
