import { IVideoPlayer, IVideoPlayerListener, UnmuteOverlayOptions, PlayerState, PlayerEvent, StatusEvent, ErrorEvent, TelemetryEvent } from './interfaces';
import type { StreamEntry } from './config/StreamConfig';

export class BaseVideoPlayer implements IVideoPlayer {
  private container: HTMLDivElement | null = null;
  private state: PlayerState = 'idle';
  private muted: boolean | undefined = undefined;
  private volume: number = 1;
  // Removed internal vid tracking; applications pass full StreamConfig
  private selectedStream: any = undefined;
  private selectedResolution: any = undefined;
  private zoom: number = 1;
  private listeners = new Set<IVideoPlayerListener>();
  private eventFns = new Set<(event: PlayerEvent) => void>();
  private overlayRoot: HTMLDivElement | null = null;
  private overlayRootShared: boolean = false;
  private previewEl: HTMLDivElement | null = null;
  private previewShared: boolean = false;
  private spinnerEl: HTMLDivElement | null = null;
  private externalSpinnerEl: HTMLDivElement | null = null;
  private previewUrl: string | null = null;
  private previewVisible = false;
  private spinnerVisible = false;
  private previewHideTimeout: number | null = null;
  private vendorObserver: MutationObserver | null = null;
  private unmuteEl: HTMLDivElement | null = null;
  private unmuteOptions: UnmuteOverlayOptions | null = null;

  constructor(container?: HTMLDivElement | null) {
    this.container = container ?? null;
  }

  // Lifecycle
  async initPlayer(source: StreamEntry): Promise<void> {
    // Placeholder init; in a real implementation, parse configs and set up media
    // Ensure overlay root exists early so vendor overlays (play buttons, spinners) can be suppressed via CSS
    this.ensureOverlayRoot();
    this.ensureVendorOverlaysHidden();
    this.state = 'ready';
    this.notify(l => l.onReady?.());
    this.emitStatus('ready', { source });
  }

  async destroyAll(): Promise<void> {
    this.state = 'destroyed';
    this.notify(l => l.onDestroy?.());
    this.emitStatus('destroyed');
    this.listeners.clear();
    // Clear all event subscribers to prevent duplicate emissions after reinit
    try { (this as any).eventFns?.clear?.(); } catch { this['eventFns'] = new Set(); }
    this.previewUrl = null;
    this.previewVisible = false;
    this.spinnerVisible = false;
    this.cleanupOverlay();
    if (this.vendorObserver) {
      try { this.vendorObserver.disconnect(); } catch {}
      this.vendorObserver = null;
    }
    if (this.previewHideTimeout) {
      window.clearTimeout(this.previewHideTimeout);
      this.previewHideTimeout = null;
    }
    this.container = null;
  }

  // Playback
  async play(): Promise<void> {
    // Keep preview visible until the first frame is detected by the app-level tracker.
    // Spinner visibility is app-provided; do not manage here.
    this.updatePreviewVisibility();
    this.updateUnmuteOverlay();
    this.state = 'playing';
    this.notify(l => l.onPlay?.());
    this.emitStatus('playing');
  }

  async pause(): Promise<void> {
    this.state = 'paused';
    this.notify(l => l.onPause?.());
    this.emitStatus('paused');
  }

  async stop(): Promise<void> {
    this.state = 'stopped';
    this.notify(l => l.onStop?.());
    this.emitStatus('stopped');
  }

  // Streams / Resolution
  async selectStream(index: any): Promise<void> {
    this.selectedStream = index;
    this.notify(l => l.onStreamSelected?.(index));
    this.emitStatus('ready', { streamSelected: index });
  }

  async setResolution(index: any): Promise<void> {
    this.selectedResolution = index;
    this.notify(l => l.onResolutionChanged?.(index));
    this.emitStatus('ready', { resolutionChanged: index });
  }

  // Identity: no internal vid tracking; setVid removed from interface

  // Audio
  setMuted(flag: boolean): void {
    this.muted = flag;
    this.notify(l => l.onMutedChanged?.(flag));
    this.emitStatus('ready', { muted: flag });
    this.updateUnmuteOverlay();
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

  // Centralized overlay reconciliation to avoid stray elements being visible
  private reconcileOverlayVisibility() {
    const root = this.overlayRoot;
    if (!root) return;
    const preview = this.previewEl;
    const spinner = this.externalSpinnerEl ?? this.spinnerEl;
    const unmute = this.unmuteEl;
    const shouldShowPreview = !!this.previewUrl && this.previewVisible;
    const shouldShowSpinner = !!this.spinnerVisible && !!spinner;
    const shouldShowUnmute = !!this.unmuteOptions && !!this.muted;
    if (preview) preview.style.display = shouldShowPreview ? 'block' : 'none';
    if (spinner) spinner.style.display = shouldShowSpinner ? 'block' : 'none';
    if (unmute) unmute.style.display = shouldShowUnmute ? 'block' : 'none';
    // Allow pointer events only when interactive unmute is shown
    root.style.pointerEvents = shouldShowUnmute ? 'auto' : 'none';
    Array.from(root.children).forEach((el) => {
      if (el === preview || el === spinner || el === unmute) return;
      (el as HTMLElement).style.display = 'none';
    });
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

  setSpinner(spinner: HTMLDivElement | null): void {
    this.externalSpinnerEl = spinner;
    if (spinner) {
      // Attach external spinner into our overlay root if not already attached
      const root = this.ensureOverlayRoot();
      if (root && spinner.parentElement !== root) {
        try { root.appendChild(spinner); } catch {}
      }
    }
    this.updateSpinnerVisibility();
  }

  // Expose spinner element for consumers that need to position UI relative to it
  getSpinner(): HTMLDivElement | null {
    return this.externalSpinnerEl ?? this.ensureSpinnerElement();
  }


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

  getOverlayRoot(): HTMLDivElement | null {
    return this.ensureOverlayRoot();
  }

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

  private ensureOverlayRoot(): HTMLDivElement | null {
    const container = this.container;
    if (!container) return null;
    if (!this.overlayRoot) {
      // Reuse an existing overlay element if one already exists for this container
      const existing = container.querySelector('.uvc-player-overlay') as HTMLDivElement | null;
      const overlay = existing || document.createElement('div');
      if (!existing) {
        overlay.className = 'uvc-player-overlay';
        Object.assign(overlay.style, {
          position: 'absolute',
          inset: '0',
          display: 'block',
          visibility: 'visible',
          pointerEvents: 'none',
          // Single fallback z-index in case vendors force z-orders; otherwise rely on DOM order
          zIndex: '1',
        } as Partial<CSSStyleDeclaration>);
      }
      const computedPosition = window.getComputedStyle(container).position;
      if (computedPosition === 'static') {
        container.style.position = 'relative';
      }
      // Add a helper class to target vendor overlays via CSS
      container.classList.add('uvc-hide-vendor-overlays');
      // Always ensure overlay is last child to control paint order without z-index churn
      if (!existing) { container.appendChild(overlay); this.overlayRootShared = false; }
      else { try { container.appendChild(overlay); } catch {}; this.overlayRootShared = true; }
      this.overlayRoot = overlay;
    }
    return this.overlayRoot;
  }

  private ensureUnmuteElement(): HTMLDivElement | null {
    const root = this.ensureOverlayRoot();
    if (!root) return null;
    if (!this.unmuteEl) {
      // Reuse existing unmute container if one already exists to avoid duplicates
      const existing = root.querySelector('.uvc-player-unmute') as HTMLDivElement | null;
      const el = existing || document.createElement('div');
      el.className = 'uvc-player-unmute';
      Object.assign(el.style, {
        position: 'absolute',
        left: '50%',
        top: '50%',
        transform: 'translate(-50%, -50%)',
        display: 'none',
        pointerEvents: 'auto',
        textAlign: 'center',
        // rely on overlay root stacking; avoid per-child z-index
      } as Partial<CSSStyleDeclaration>);

      if (!existing) {
        // Build default inner content (button + helper)
        const { btn, help } = this.buildDefaultUnmuteContent();
        el.appendChild(btn);
        el.appendChild(help);
        root.appendChild(el);
      }
      this.unmuteEl = el;
    }
    return this.unmuteEl;
  }

  private ensurePreviewElement(): HTMLDivElement | null {
    const root = this.ensureOverlayRoot();
    if (!root) return null;
    if (!this.previewEl) {
      const existing = root.querySelector('.uvc-player-preview') as HTMLDivElement | null;
      if (existing) {
        this.previewEl = existing;
        this.previewShared = true;
      } else {
        const el = document.createElement('div');
        el.className = 'uvc-player-preview';
        Object.assign(el.style, {
          position: 'absolute',
          inset: '0',
          backgroundSize: 'cover',
          backgroundPosition: 'top center',
          backgroundRepeat: 'no-repeat',
          transition: 'opacity 0.3s ease',
          opacity: '0',
          pointerEvents: 'none',
          // rely on overlay root stacking
        } as Partial<CSSStyleDeclaration>);
        root.appendChild(el);
        this.previewEl = el;
        this.previewShared = false;
      }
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
    this.reconcileOverlayVisibility();
  }

  private updateSpinnerVisibility() {
    const el = this.externalSpinnerEl ?? this.spinnerEl;
    if (!el) return;
    el.style.display = this.spinnerVisible ? 'block' : 'none';
    this.reconcileOverlayVisibility();
  }

  // Public controls for spinner visibility
  showSpinner(): void {
    this.spinnerVisible = true;
    if (!this.externalSpinnerEl) this.ensureSpinnerElement();
    this.updateSpinnerVisibility();
  }
  hideSpinner(): void {
    this.spinnerVisible = false;
    this.updateSpinnerVisibility();
  }

  private cleanupOverlay() {
    this.spinnerEl?.remove();
    this.externalSpinnerEl = null;
    if (this.previewEl && !this.previewShared) {
      this.previewEl.remove();
    }
    this.unmuteEl?.remove();
    if (this.overlayRoot && !this.overlayRootShared) {
      this.overlayRoot.remove();
    }
    this.spinnerEl = null;
    this.previewEl = null;
    this.previewShared = false;
    this.unmuteEl = null;
    this.overlayRoot = null;
    this.overlayRootShared = false;
  }

  private ensureSpinnerStyles() {
    const id = 'uvc-player-spinner-style';
    if (document.getElementById(id)) return;
    const style = document.createElement('style');
    style.id = id;
    style.textContent = '@keyframes uvc-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }';
    document.head.appendChild(style);
  }

  // Public: configure custom unmute overlay
  setUnmuteOverlay(options: UnmuteOverlayOptions | null): void {
    this.unmuteOptions = options;
    if (!options) {
      if (this.unmuteEl) this.unmuteEl.style.display = 'none';
      // Stop vendor overlay observer when not needed
      if (this.vendorObserver) {
        try { this.vendorObserver.disconnect(); } catch {}
        this.vendorObserver = null;
      }
      return;
    }
    const el = this.ensureUnmuteElement();
    if (!el) return;
    // If a custom element is provided, render it and attach optional click-to-unmute behavior
    if (options.element) {
      // Clear and insert custom content
      while (el.firstChild) el.removeChild(el.firstChild);
      el.appendChild(options.element);
      if (options.clickToUnmute !== false) {
        el.onclick = () => { try { this.setMuted(false); } catch {} try { this.play(); } catch {} };
      } else {
        el.onclick = null;
      }
    } else {
      // Ensure default content exists
      let btn = el.querySelector('button');
      let help = el.querySelector('.uvc-player-unmute-sub') as HTMLDivElement | null;
      if (!btn || !help) {
        while (el.firstChild) el.removeChild(el.firstChild);
        const built = this.buildDefaultUnmuteContent();
        btn = built.btn;
        help = built.help;
        el.appendChild(btn);
        el.appendChild(help);
      }
      if (btn && options.label) btn.textContent = options.label;
      if (help) {
        const text = options.subLabel ?? '';
        help.textContent = text;
        help.style.display = text ? 'block' : 'none';
      }
      el.onclick = null; // button handles click
    }
    if (options.position === 'bottom') {
      Object.assign(el.style, {
        top: 'auto',
        bottom: '24px',
        transform: 'translateX(-50%)',
      } as Partial<CSSStyleDeclaration>);
    } else {
      Object.assign(el.style, {
        top: '50%',
        bottom: 'auto',
        transform: 'translate(-50%, -50%)',
      } as Partial<CSSStyleDeclaration>);
    }
    this.updateUnmuteOverlay();
    this.ensureVendorOverlaysHidden();
    this.reconcileOverlayVisibility();
  }

  private buildDefaultUnmuteContent(): { btn: HTMLButtonElement; help: HTMLDivElement } {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Tap to unmute');
    // Icon-style button (no circular background)
    Object.assign(btn.style, {
      appearance: 'none',
      border: 'none',
      background: 'transparent',
      color: '#fff',
      width: 'auto',
      height: 'auto',
      padding: '0',
      borderRadius: '0',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      cursor: 'pointer',
      // Add a soft outline via drop shadow around white icon for contrast
      filter: 'drop-shadow(0 0 4px rgba(0,0,0,0.8)) drop-shadow(0 0 2px rgba(0,0,0,0.6))'
    } as Partial<CSSStyleDeclaration>);
    // Icon image (self-hosted) enlarged to 56px to replace old circle
    btn.innerHTML = `<img src="/assets/icons/unmute.svg" alt="Unmute" width="56" height="56" style="display:block;" />`;
    btn.addEventListener('click', () => {
      try { this.setMuted(false); } catch {}
      try { /* Some players require an explicit play after unmuting */ this.play(); } catch {}
    });

    const help = document.createElement('div');
    help.className = 'uvc-player-unmute-sub';
    Object.assign(help.style, { marginTop: '8px', color: 'rgba(255,255,255,0.9)', fontSize: '12px', textShadow: '0 1px 2px rgba(0,0,0,0.5)' } as Partial<CSSStyleDeclaration>);
    help.textContent = '';

    return { btn, help };
  }

  getUnmuteOverlay(): UnmuteOverlayOptions | null {
    return this.unmuteOptions ?? null;
  }

  private updateUnmuteOverlay() {
    if (!this.unmuteOptions) return;
    const el = this.ensureUnmuteElement();
    if (!el) return;
    const shouldShow = !!this.muted;
    el.style.display = shouldShow ? 'block' : 'none';
    if (shouldShow) this.ensureVendorOverlaysHidden();
    this.reconcileOverlayVisibility();
  }

  // Hide native/vendor "click to unmute" overlays that some SDKs add
  private ensureVendorOverlaysHidden() {
    const container = this.getContainer();
    if (!container) return;
    // One-off pass
    this.hideVendorOverlaysIn(container);
    // Observe future DOM changes
    if (!this.vendorObserver) {
      this.vendorObserver = new MutationObserver((records) => {
        for (const r of records) {
          r.addedNodes.forEach((n) => {
            if (n instanceof HTMLElement) this.hideVendorOverlaysIn(n);
          });
        }
      });
      try {
        this.vendorObserver.observe(container, { childList: true, subtree: true });
      } catch {}
    }
    // CSS-based suppression within container
    this.injectVendorHideStyle();
  }

  private hideVendorOverlaysIn(root: HTMLElement) {
    const candidates = root.querySelectorAll<HTMLElement>([
      '[aria-label*="unmute" i]',
      '[aria-label*="play" i]',
      '[class*="unmute" i]:not(.uvc-player-unmute):not(.uvc-player-unmute *)',
      '[class*="center-play" i]',
      '[class*="center_play" i]',
      '[class*="play-icon" i]',
      '[class*="play_button" i]',
      '[class*="play-button" i]',
      '[class*="big-play" i]',
      '[class*="centerbutton" i]',
      '[data-title*="unmute" i]',
      /* BytePlus overlays are normalized by z-index CSS instead of hidden */
      '.xgplayer-error',
      '.xgplayer-toast',
      '.xgplayer-error-panel',
      '.xgplayer-start',
      '.xgplayer-poster',
      // BytePlus/XGPlayer gradient overlay inside trigger
      'xg-trigger .gradient',
      '.xgplayer .trigger .gradient',
      '.trigger .gradient',
      // common spinner/loading indicators
      '[class*="spinner" i]',
      '[class*="loading" i]',
      '[class*="loader" i]',
      '[class*="progress" i]',
      '[class*="error" i]',
      '[class*="timeout" i]',
      '.unmute:not(.uvc-player-unmute):not(.uvc-player-unmute *)',
    ].join(','));
    candidates.forEach((el) => {
      if (el.closest('.uvc-player-unmute')) return;
      el.style.display = 'none';
      el.style.visibility = 'hidden';
      el.style.pointerEvents = 'none';
    });
    // Text matching fallback
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
    let node: Node | null;
    while ((node = walker.nextNode())) {
      const el = node as HTMLElement;
      const txt = (el.innerText || '').trim().toLowerCase();
      if (!txt) continue;
      if (el.closest('.uvc-player-unmute')) continue;
      if (txt.includes('click to unmute') || txt === 'unmute' || /unmute/.test(txt)) {
        el.style.display = 'none';
        el.style.visibility = 'hidden';
        el.style.pointerEvents = 'none';
      }
    }
  }

  private injectVendorHideStyle() {
    const id = 'uvc-vendor-unmute-hide-style';
    if (document.getElementById(id)) return;
    const style = document.createElement('style');
    style.id = id;
    style.textContent = `
      .uvc-hide-vendor-overlays [aria-label*="unmute" i]:not(.uvc-player-unmute):not(.uvc-player-unmute *),
      .uvc-hide-vendor-overlays [class*="unmute" i]:not(.uvc-player-unmute):not(.uvc-player-unmute *),
      .uvc-hide-vendor-overlays [aria-label*="play" i]:not(.uvc-player-overlay *):not(.uvc-player-preview):not(.uvc-player-preview *),
      .uvc-hide-vendor-overlays [class*="center-play" i],
      .uvc-hide-vendor-overlays [class*="center_play" i],
      .uvc-hide-vendor-overlays [class*="play-icon" i],
      .uvc-hide-vendor-overlays [class*="play_button" i],
      .uvc-hide-vendor-overlays [class*="play-button" i],
      .uvc-hide-vendor-overlays [class*="big-play" i],
      .uvc-hide-vendor-overlays [class*="centerbutton" i],
      .uvc-hide-vendor-overlays [data-title*="unmute" i],
      /* BytePlus overlays are normalized by z-index CSS instead of hidden */
      .uvc-hide-vendor-overlays .xgplayer-error,
      .uvc-hide-vendor-overlays .xgplayer-toast,
      .uvc-hide-vendor-overlays .xgplayer-error-panel,
      .uvc-hide-vendor-overlays .xgplayer-start,
      .uvc-hide-vendor-overlays .xgplayer-poster,
      .uvc-hide-vendor-overlays [class*="spinner" i],
      .uvc-hide-vendor-overlays [class*="loading" i],
      .uvc-hide-vendor-overlays [class*="loader" i],
      .uvc-hide-vendor-overlays [class*="progress" i],
      .uvc-hide-vendor-overlays [class*="error" i],
      .uvc-hide-vendor-overlays [class*="timeout" i],
      .uvc-hide-vendor-overlays [class*="mask" i],
      .uvc-hide-vendor-overlays .xgplayer-mask,
      .uvc-hide-vendor-overlays .veplayer-mask,
      /* BytePlus/XGPlayer gradient overlay inside trigger */
      .uvc-hide-vendor-overlays xg-trigger .gradient,
      .uvc-hide-vendor-overlays .xgplayer .trigger .gradient,
      .uvc-hide-vendor-overlays .trigger .gradient {
        display: none !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }
      /* Ensure our overlay root itself is never suppressed by vendor rules */
      .uvc-player-overlay { display: block !important; visibility: visible !important; }

      /* Normalize common BytePlus overlays layering to avoid covering our overlay */
      .uvc-hide-vendor-overlays .veplayer_center_status,
      .uvc-hide-vendor-overlays .veplayer-center-status,
      .uvc-hide-vendor-overlays .veplayer-error,
      .uvc-hide-vendor-overlays .veplayer_error,
      .uvc-hide-vendor-overlays .veplayer-error-panel,
      .uvc-hide-vendor-overlays .veplayer_error_panel,
      .uvc-hide-vendor-overlays .veplayer-mask {
        z-index: auto !important;
        pointer-events: none !important;
      }
    `;
    document.head.appendChild(style);
  }
}
