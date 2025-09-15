import { IVideoPlayer, IVideoPlayerListener } from './interfaces';

type PlayerState = 'idle' | 'ready' | 'playing' | 'paused' | 'stopped' | 'destroyed';

export class BaseVideoPlayer implements IVideoPlayer {
  private container: HTMLDivElement | null = null;
  private state: PlayerState = 'idle';
  private muted: boolean | undefined = undefined;
  private volume: number = 1;
  private vid: string = '';
  private selectedStream: any = undefined;
  private selectedResolution: any = undefined;
  private zoom: number = 1;
  private listeners = new Set<IVideoPlayerListener>();
  private eventFn: any = null;
  private overlayRoot: HTMLDivElement | null = null;
  private previewEl: HTMLDivElement | null = null;
  private spinnerEl: HTMLDivElement | null = null;
  private previewUrl: string | null = null;
  private previewVisible = false;
  private spinnerVisible = false;
  private previewHideTimeout: number | null = null;

  constructor(container?: HTMLDivElement | null) {
    this.container = container ?? null;
  }

  // Lifecycle
  async initPlayer(action: string, sourceConfig: string): Promise<void> {
    // Placeholder init; in a real implementation, parse configs and set up media
    this.state = 'ready';
    this.notify(l => l.onReady?.());
    this.callEventFn('ready', { action, sourceConfig });
  }

  async destroyAll(): Promise<void> {
    this.state = 'destroyed';
    this.notify(l => l.onDestroy?.());
    this.callEventFn('destroy', undefined);
    this.listeners.clear();
    this.previewUrl = null;
    this.previewVisible = false;
    this.spinnerVisible = false;
    this.cleanupOverlay();
    if (this.previewHideTimeout) {
      window.clearTimeout(this.previewHideTimeout);
      this.previewHideTimeout = null;
    }
    this.container = null;
  }

  // Playback
  async play(): Promise<void> {
    this.previewVisible = false;
    this.spinnerVisible = false;
    this.updatePreviewVisibility();
    this.updateSpinnerVisibility();
    this.state = 'playing';
    this.notify(l => l.onPlay?.());
    this.callEventFn('play', undefined);
  }

  async pause(): Promise<void> {
    this.state = 'paused';
    this.notify(l => l.onPause?.());
    this.callEventFn('pause', undefined);
  }

  async stop(): Promise<void> {
    this.state = 'stopped';
    this.notify(l => l.onStop?.());
    this.callEventFn('stop', undefined);
  }

  // Streams / Resolution
  async selectStream(index: any): Promise<void> {
    this.selectedStream = index;
    this.notify(l => l.onStreamSelected?.(index));
    this.callEventFn('streamSelected', index);
  }

  async setResolution(index: any): Promise<void> {
    this.selectedResolution = index;
    this.notify(l => l.onResolutionChanged?.(index));
    this.callEventFn('resolutionChanged', index);
  }

  // Identity
  async setVid(vid: string): Promise<void> {
    this.vid = vid;
    this.notify(l => l.onVidChanged?.(vid));
    this.callEventFn('vidChanged', vid);
  }

  // Audio
  setMuted(flag: boolean): void {
    this.muted = flag;
    this.notify(l => l.onMutedChanged?.(flag));
    this.callEventFn('mutedChanged', flag);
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
    this.callEventFn('volumeChanged', this.volume);
  }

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

  setPreviewImage(url: string | null): void {
    this.previewUrl = url ?? null;
    this.previewVisible = !!url;
    if (!url) {
      this.updatePreviewVisibility();
      return;
    }
    const el = this.ensurePreviewElement();
    if (!el) return;
    const safeUrl = url.replace(/"/g, '\\"');
    el.style.backgroundImage = `url("${safeUrl}")`;
    this.updatePreviewVisibility();
  }

  setSpinner(visible: boolean): void {
    this.spinnerVisible = visible;
    if (visible) this.ensureSpinnerElement();
    this.updateSpinnerVisibility();
  }

  // Listeners
  setPlayerCallbackEvents(eventFn: any): void {
    this.eventFn = eventFn;
  }

  setPlayerListeners(listener: IVideoPlayerListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  // Container
  getContainer(): HTMLDivElement | null {
    return this.container;
  }

  getOverlayRoot(): HTMLDivElement | null {
    return this.ensureOverlayRoot();
  }

  // Internals
  private setZoom(value: number) {
    this.zoom = value;
    this.notify(l => l.onZoomChanged?.(this.zoom));
    this.callEventFn('zoomChanged', this.zoom);
  }

  private notify(fn: (l: IVideoPlayerListener) => void) {
    for (const l of this.listeners) {
      try {
        fn(l);
      } catch (e) {
        // Listener errors should not crash the player
        this.callEventFn('listenerError', e);
      }
    }
  }

  private callEventFn(type: string, payload: unknown) {
    try {
      this.eventFn?.(type, payload);
    } catch {
      // ignore
    }
  }

  private ensureOverlayRoot(): HTMLDivElement | null {
    const container = this.container;
    if (!container) return null;
    if (!this.overlayRoot) {
      const overlay = document.createElement('div');
      overlay.className = 'uvc-player-overlay';
      Object.assign(overlay.style, {
        position: 'absolute',
        inset: '0',
        pointerEvents: 'none',
        zIndex: '10',
      } as Partial<CSSStyleDeclaration>);
      const computedPosition = window.getComputedStyle(container).position;
      if (computedPosition === 'static') {
        container.style.position = 'relative';
      }
      container.appendChild(overlay);
      this.overlayRoot = overlay;
    }
    return this.overlayRoot;
  }

  private ensurePreviewElement(): HTMLDivElement | null {
    const root = this.ensureOverlayRoot();
    if (!root) return null;
    if (!this.previewEl) {
      const el = document.createElement('div');
      el.className = 'uvc-player-preview';
      Object.assign(el.style, {
        position: 'absolute',
        inset: '0',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        transition: 'opacity 0.3s ease',
        opacity: '0',
        pointerEvents: 'none',
      } as Partial<CSSStyleDeclaration>);
      root.appendChild(el);
      this.previewEl = el;
    }
    return this.previewEl;
  }

  private ensureSpinnerElement(): HTMLDivElement | null {
    const root = this.ensureOverlayRoot();
    if (!root) return null;
    if (!this.spinnerEl) {
      this.ensureSpinnerStyles();
      const el = document.createElement('div');
      el.className = 'uvc-player-spinner';
      Object.assign(el.style, {
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        display: 'none',
        pointerEvents: 'none',
      } as Partial<CSSStyleDeclaration>);
      const circle = document.createElement('div');
      Object.assign(circle.style, {
        width: '44px',
        height: '44px',
        border: '4px solid rgba(255,255,255,0.35)',
        borderTopColor: '#ffffff',
        borderRadius: '50%',
        animation: 'uvc-spin 0.8s linear infinite',
      } as Partial<CSSStyleDeclaration>);
      el.appendChild(circle);
      root.appendChild(el);
      this.spinnerEl = el;
    }
    return this.spinnerEl;
  }

  private updatePreviewVisibility() {
    if (!this.previewEl) return;
    if (this.previewHideTimeout) {
      window.clearTimeout(this.previewHideTimeout);
      this.previewHideTimeout = null;
    }

    if (this.previewVisible) {
      this.previewEl.style.opacity = '1';
      this.previewEl.style.display = 'block';
    } else {
      this.previewEl.style.opacity = '0';
      this.previewHideTimeout = window.setTimeout(() => {
        if (!this.previewVisible && this.previewEl) {
          this.previewEl.style.display = 'none';
        }
        this.previewHideTimeout = null;
      }, 300);
    }
  }

  private updateSpinnerVisibility() {
    if (!this.spinnerEl) return;
    this.spinnerEl.style.display = this.spinnerVisible ? 'block' : 'none';
  }

  private cleanupOverlay() {
    this.spinnerEl?.remove();
    this.previewEl?.remove();
    this.overlayRoot?.remove();
    this.spinnerEl = null;
    this.previewEl = null;
    this.overlayRoot = null;
  }

  private ensureSpinnerStyles() {
    const id = 'uvc-player-spinner-style';
    if (document.getElementById(id)) return;
    const style = document.createElement('style');
    style.id = id;
    style.textContent = '@keyframes uvc-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }';
    document.head.appendChild(style);
  }
}
