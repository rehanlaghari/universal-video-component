import { IVideoPlayer, IVideoPlayerListener, UnmuteOverlayOptions, PlayerState, PlayerEvent, StatusEvent, ErrorEvent, TelemetryEvent } from './interfaces';
import { OverlayController } from './ui/OverlayController';
import type { StreamEntry } from './config/StreamConfig';

/**
 * BaseVideoPlayer
 *
 * Minimal player base that hosts a container and a vendor‑agnostic overlay
 * layer (preview, spinner, unmute). It provides a small set of core APIs and
 * surfaces unified status/telemetry/error events. Concrete engine adapters and
 * facades derive from this class.
 */
export class BaseVideoPlayer implements IVideoPlayer {
  private container: HTMLDivElement | null = null;
  private state: PlayerState = 'idle';
  private muted: boolean | undefined = undefined;
  private volume: number = 1;
  // Removed internal stream/resolution tracking; facade handles selection
  private zoom: number = 1;
  private listeners = new Set<IVideoPlayerListener>();
  private eventFns = new Set<(event: PlayerEvent) => void>();
  private overlay: OverlayController | null = null;

  constructor(container?: HTMLDivElement | null) {
    this.container = container ?? null;
    this.overlay = new OverlayController(() => this.getContainer(), () => this.setMuted(false));
  }

  // Lifecycle
  async initPlayer(source: StreamEntry): Promise<void> {
    // Placeholder init; in a real implementation, parse configs and set up media
    // Ensure overlay root exists early so vendor overlays can be normalized via CSS
    this.overlay?.getOverlayRoot();
    this.state = 'ready';
    this.notify(l => l.onReady?.());
    this.emitStatus('ready', { source, muted: !!this.muted });
  }

  async destroyAll(): Promise<void> {
    this.state = 'destroyed';
    this.notify(l => l.onDestroy?.());
    this.emitStatus('destroyed', { muted: !!this.muted });
    this.listeners.clear();
    // Clear all event subscribers to prevent duplicate emissions after reinit
    try { (this as any).eventFns?.clear?.(); } catch { this['eventFns'] = new Set(); }
    try { this.overlay?.dispose(); } catch {}
    this.container = null;
  }

  // Playback
  async play(): Promise<void> {
    // Overlay is managed by controller and engine-specific logic
    this.overlay?.updateUnmuteOverlay(this.muted ?? false);
    this.state = 'playing';
    this.notify(l => l.onPlay?.());
    this.emitStatus('playing', { muted: !!this.muted });
  }

  async pause(): Promise<void> {
    this.state = 'paused';
    this.notify(l => l.onPause?.());
    this.emitStatus('paused', { muted: !!this.muted });
  }

  async stop(): Promise<void> {
    this.state = 'stopped';
    this.notify(l => l.onStop?.());
    this.emitStatus('stopped', { muted: !!this.muted });
  }

  // Identity: no internal vid tracking; setVid removed from interface

  // Audio
  setMuted(flag: boolean): void {
    if (this.muted === flag) return; // Avoid redundant work and overlay churn
    this.muted = flag;
    this.notify(l => l.onMutedChanged?.(flag));
    this.emitStatus('ready', { muted: flag });
    this.overlay?.updateUnmuteOverlay(this.muted ?? false);
    try { this.emitTelemetry('ui:unmute' as any, { action: flag ? 'show' : 'hide', source: 'muted-change' }); } catch {}
  }

  getMuted(): boolean | undefined {
    return this.muted;
  }

  getVolume(): number {
    return this.volume;
  }

  setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value));
    this.notify(l => l.onVolumeChanged?.(this.volume));
    this.emitStatus('ready', { volume: this.volume });
  }

  // Schedule overlay reconciliation on next animation frame to coalesce updates
  private scheduleOverlayReconcile() { /* handled by OverlayController */ }

  // Centralized overlay reconciliation to avoid stray elements being visible
  private doReconcileOverlayVisibility() { /* handled by OverlayController */ }

  // Zoom
  zoomIn(adjust: number): void {
    this.setZoom(this.zoom + Math.abs(adjust));
  }

  zoomOut(adjust: number): void {
    this.setZoom(Math.max(1, this.zoom - Math.abs(adjust)));
  }

  resetZoom(): void {
    this.setZoom(1);
  }

  /** Show/replace or hide the preview image (fades out on hide). */
  setPreviewImage(url: string | null): void { this.overlay?.setPreviewImage(url); try { this.emitTelemetry('ui:preview' as any, { action: url ? 'show' : 'hide' }); } catch {} }

  setSpinner(spinner: HTMLDivElement | null): void { this.overlay?.setSpinner(spinner); }

  // Expose spinner element for consumers that need to position UI relative to it
  getSpinner(): HTMLDivElement | null { return this.overlay?.getSpinner() ?? null; }


  // Listeners
  subscribe(handler: (event: PlayerEvent) => void): () => void {
    this.eventFns.add(handler);
    return () => {
      try { this.eventFns.delete(handler); } catch {}
    };
  }

  // Optional direct unsubscribe helper when you have the original handler
  unsubscribe(handler: (event: PlayerEvent) => void): void {
    try { this.eventFns.delete(handler); } catch {}
  }

  // setPlayerListeners was removed from the public API

  // Container
  getContainer(): HTMLDivElement | null {
    return this.container;
  }

  getOverlayRoot(): HTMLDivElement | null { return this.overlay?.getOverlayRoot() ?? null; }

  // Internals
  getState(): PlayerState {
    return this.state;
  }

  private setZoom(value: number) {
    this.zoom = value;
    this.notify(l => l.onZoomChanged?.(this.zoom));
    this.emitStatus('ready', { zoom: this.zoom });
  }

  private notify(fn: (l: IVideoPlayerListener) => void) {
    for (const l of this.listeners) {
      try {
        fn(l);
      } catch (e) {
        // Listener errors should not crash the player
        this.emitError('listener_error', 'Listener callback error', e);
      }
    }
  }

  protected emitEvent(event: PlayerEvent) {
    for (const fn of Array.from(this.eventFns)) {
      try { fn(event); } catch { /* ignore */ }
    }
  }
  protected emitStatus(status: StatusEvent['status'], detail?: any) {
    this.emitEvent({ kind: 'status', status, detail });
  }
  protected emitTelemetry<T extends TelemetryEvent['type']>(type: T, data: any) {
    this.emitEvent({ kind: 'telemetry', type, data } as TelemetryEvent);
  }
  protected emitError(code: string, message: string, cause?: unknown) {
    this.emitEvent({ kind: 'error', code, message, cause } as ErrorEvent);
  }

  // Public controls for spinner visibility
  showSpinner(): void { this.overlay?.showSpinner(); try { this.emitTelemetry('ui:spinner' as any, { action: 'show' }); } catch {} }
  hideSpinner(): void { this.overlay?.hideSpinner(); try { this.emitTelemetry('ui:spinner' as any, { action: 'hide' }); } catch {} }
  // Public: configure custom unmute overlay
  setUnmuteOverlay(options: UnmuteOverlayOptions | null): void { this.overlay?.setUnmuteOverlay(options); try { this.emitTelemetry('ui:unmute' as any, { action: options ? 'show' : 'hide', source: 'config' }); } catch {} }

  getUnmuteOverlay(): UnmuteOverlayOptions | null { return this.overlay?.getUnmuteOverlay() ?? null; }
}
