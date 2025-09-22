import type { UnmuteOverlayOptions } from '../interfaces';

/**
 * OverlayController
 *
 * Engine‑agnostic overlay manager for the player container. It renders and
 * controls three lightweight layers:
 * - Preview image: covers the container until playback; fades out (1s) on hide.
 * - Spinner: centered throbber shown during startup/buffering when requested.
 * - Unmute overlay: optional tap/click affordance to request a user gesture.
 *
 * The controller also suppresses common vendor overlays inside the container
 * to keep UX consistent across engines.
 */
export class OverlayController {
  private getContainer: () => HTMLDivElement | null;
  private onUnmute: () => void;

  private overlayRoot: HTMLDivElement | null = null;
  private overlayRootShared = false;
  private previewEl: HTMLDivElement | null = null;
  private previewShared = false;
  private spinnerEl: HTMLDivElement | null = null;
  private externalSpinnerEl: HTMLDivElement | null = null;
  private unmuteEl: HTMLDivElement | null = null;
  private unmuteOptions: UnmuteOverlayOptions | null = null;
  private previewUrl: string | null = null;
  private previewVisible = false;
  private spinnerVisible = false;
  private previewHideTimeout: number | null = null;
  private vendorObserver: MutationObserver | null = null;
  private lastUserUnmuteAt = 0;
  private overlayFrameId: number | null = null;
  private overlayDirty = false;

  constructor(getContainer: () => HTMLDivElement | null, onUnmute: () => void) {
    this.getContainer = getContainer;
    this.onUnmute = onUnmute;
  }

  // Public API
  getOverlayRoot(): HTMLDivElement | null { return this.ensureOverlayRoot(); }
  getSpinner(): HTMLDivElement | null { return this.externalSpinnerEl ?? this.ensureSpinnerElement(); }
  getUnmuteOverlay(): UnmuteOverlayOptions | null { return this.unmuteOptions; }

  setPreviewImage(url: string | null): void {
    this.previewUrl = url ?? null;
    this.previewVisible = !!url;
    if (!url) { this.updatePreviewVisibility(); return; }
    const el = this.ensurePreviewElement(); if (!el) return;
    const safe = url!.replace(/"/g, '\\"');
    el.style.backgroundImage = `url("${safe}")`;
    this.updatePreviewVisibility();
  }

  setSpinner(spinner: HTMLDivElement | null): void {
    this.externalSpinnerEl = spinner;
    if (spinner) {
      const root = this.ensureOverlayRoot();
      if (root && spinner.parentElement !== root) { try { root.appendChild(spinner); } catch {} }
    }
    this.updateSpinnerVisibility();
  }
  showSpinner(): void { this.spinnerVisible = true; if (!this.externalSpinnerEl) this.ensureSpinnerElement(); this.updateSpinnerVisibility(); }
  hideSpinner(): void { this.spinnerVisible = false; this.updateSpinnerVisibility(); }

  setUnmuteOverlay(options: UnmuteOverlayOptions | null): void {
    this.unmuteOptions = options;
    if (!options) {
      if (this.unmuteEl) this.unmuteEl.style.display = 'none';
      if (this.vendorObserver) { try { this.vendorObserver.disconnect(); } catch {} this.vendorObserver = null; }
      return;
    }
    const el = this.ensureUnmuteElement(); if (!el) return;
    if (options.element) {
      while (el.firstChild) el.removeChild(el.firstChild);
      el.appendChild(options.element);
      if (options.clickToUnmute !== false) el.onclick = () => { this.markUserUnmute(); this.onUnmute(); };
      else el.onclick = null;
    } else {
      // Default content
      let btn = el.querySelector('button');
      let help = el.querySelector('.uvc-player-unmute-sub') as HTMLDivElement | null;
      if (!btn || !help) {
        while (el.firstChild) el.removeChild(el.firstChild);
        const built = this.buildDefaultUnmuteContent();
        btn = built.btn; help = built.help;
        el.appendChild(btn); el.appendChild(help);
      }
      if (btn && options.label) (btn as HTMLButtonElement).textContent = options.label;
      if (help) { const text = options.subLabel ?? ''; help.textContent = text; help.style.display = text ? 'block' : 'none'; }
      el.onclick = null;
    }
    if (options.position === 'bottom') Object.assign(el.style, { top: 'auto', bottom: '24px', transform: 'translateX(-50%)' } as Partial<CSSStyleDeclaration>);
    else Object.assign(el.style, { top: '50%', bottom: 'auto', transform: 'translate(-50%, -50%)' } as Partial<CSSStyleDeclaration>);
    this.updateUnmuteOverlay(false);
    this.ensureVendorOverlaysHidden();
    this.scheduleOverlayReconcile();
  }

  updateUnmuteOverlay(isMuted: boolean | null): void {
    if (!this.unmuteOptions) return;
    const el = this.ensureUnmuteElement(); if (!el) return;
    const muted = isMuted == null ? false : isMuted;
    const withinGrace = (Date.now() - this.lastUserUnmuteAt) < 5000;
    const shouldShow = muted && !withinGrace;
    el.style.display = shouldShow ? 'block' : 'none';
    if (shouldShow) this.ensureVendorOverlaysHidden();
    this.scheduleOverlayReconcile();
  }

  dispose(): void {
    if (this.previewHideTimeout) { try { window.clearTimeout(this.previewHideTimeout); } catch {} this.previewHideTimeout = null; }
    if (this.vendorObserver) { try { this.vendorObserver.disconnect(); } catch {} this.vendorObserver = null; }
    try { if (this.spinnerEl) this.spinnerEl.remove(); } catch {}
    this.externalSpinnerEl = null;
    try { if (this.previewEl && !this.previewShared) this.previewEl.remove(); } catch {}
    try { this.unmuteEl?.remove(); } catch {}
    if (this.overlayRoot && !this.overlayRootShared) { try { this.overlayRoot.remove(); } catch {} }
    this.spinnerEl = null;
    this.previewEl = null;
    this.previewShared = false;
    this.unmuteEl = null;
    this.overlayRoot = null;
    this.overlayRootShared = false;
  }

  // Internals
  private markUserUnmute() { this.lastUserUnmuteAt = Date.now(); }
  private ensureOverlayRoot(): HTMLDivElement | null {
    const container = this.getContainer(); if (!container) return null;
    if (!this.overlayRoot) {
      const existing = container.querySelector('.uvc-player-overlay') as HTMLDivElement | null;
      const overlay = existing || document.createElement('div');
      if (!existing) {
        overlay.className = 'uvc-player-overlay';
        Object.assign(overlay.style, { position: 'absolute', inset: '0', display: 'block', visibility: 'visible', pointerEvents: 'none', zIndex: '1' } as Partial<CSSStyleDeclaration>);
      }
      const computedPosition = window.getComputedStyle(container).position;
      if (computedPosition === 'static') container.style.position = 'relative';
      container.classList.add('uvc-hide-vendor-overlays');
      if (!existing) { container.appendChild(overlay); this.overlayRootShared = false; }
      else { try { container.appendChild(overlay); } catch {}; this.overlayRootShared = true; }
      this.overlayRoot = overlay;
      // Ensure vendor overlays are hidden/normalized from the start and keep observing for changes
      try { this.ensureVendorOverlaysHidden(); } catch {}
    }
    return this.overlayRoot;
  }
  private ensurePreviewElement(): HTMLDivElement | null {
    const root = this.ensureOverlayRoot(); if (!root) return null;
    if (!this.previewEl) {
      const existing = root.querySelector('.uvc-player-preview') as HTMLDivElement | null;
      if (existing) { this.previewEl = existing; this.previewShared = true; }
      else {
        const el = document.createElement('div');
        el.className = 'uvc-player-preview';
        Object.assign(el.style, { position: 'absolute', inset: '0', backgroundSize: 'cover', backgroundPosition: 'top center', backgroundRepeat: 'no-repeat', transition: 'opacity 1s ease', opacity: '0', pointerEvents: 'none' } as Partial<CSSStyleDeclaration>);
        root.appendChild(el); this.previewEl = el; this.previewShared = false;
      }
    }
    return this.previewEl;
  }
  private ensureSpinnerElement(): HTMLDivElement | null {
    const root = this.ensureOverlayRoot(); if (!root) return null;
    if (!this.spinnerEl) {
      this.ensureSpinnerStyles();
      const el = document.createElement('div');
      el.className = 'uvc-player-spinner';
      Object.assign(el.style, { position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', display: 'none', pointerEvents: 'none' } as Partial<CSSStyleDeclaration>);
      const circle = document.createElement('div');
      Object.assign(circle.style, { width: '44px', height: '44px', border: '4px solid rgba(255,255,255,0.35)', borderTopColor: '#ffffff', borderRadius: '50%', animation: 'uvc-spin 0.8s linear infinite' } as Partial<CSSStyleDeclaration>);
      el.appendChild(circle); root.appendChild(el); this.spinnerEl = el;
    }
    return this.spinnerEl;
  }
  private ensureUnmuteElement(): HTMLDivElement | null {
    const root = this.ensureOverlayRoot(); if (!root) return null;
    if (!this.unmuteEl) {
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
      } as Partial<CSSStyleDeclaration>);
      if (!existing) {
        const { btn, help } = this.buildDefaultUnmuteContent();
        el.appendChild(btn);
        el.appendChild(help);
        root.appendChild(el);
      }
      this.unmuteEl = el;
    }
    return this.unmuteEl;
  }
  private ensureSpinnerStyles() { const id = 'uvc-player-spinner-style'; if (document.getElementById(id)) return; const style = document.createElement('style'); style.id = id; style.textContent = '@keyframes uvc-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }'; document.head.appendChild(style); }
  private updatePreviewVisibility() {
    if (!this.previewEl) return;
    if (this.previewHideTimeout) { window.clearTimeout(this.previewHideTimeout); this.previewHideTimeout = null; }
    if (this.previewVisible) { this.previewEl.style.opacity = '1'; this.previewEl.style.display = 'block'; }
    else {
      this.previewEl.style.opacity = '0';
      // Wait for the fade-out to complete (1s) before removing from layout
      this.previewHideTimeout = window.setTimeout(() => { if (!this.previewVisible && this.previewEl) this.previewEl.style.display = 'none'; this.previewHideTimeout = null; }, 1000);
    }
    this.scheduleOverlayReconcile();
  }
  private updateSpinnerVisibility() { const el = this.externalSpinnerEl ?? this.spinnerEl; if (!el) return; el.style.display = this.spinnerVisible ? 'block' : 'none'; this.scheduleOverlayReconcile(); }
  private scheduleOverlayReconcile() {
    this.overlayDirty = true;
    if (this.overlayFrameId != null) return;
    this.overlayFrameId = window.requestAnimationFrame(() => { this.overlayFrameId = null; const dirty = this.overlayDirty; this.overlayDirty = false; if (dirty) this.doReconcileOverlayVisibility(); });
  }
  private doReconcileOverlayVisibility() {
    const root = this.overlayRoot; if (!root) return;
    const preview = this.previewEl; const spinner = this.externalSpinnerEl ?? this.spinnerEl; const unmute = this.unmuteEl;
    const shouldShowPreview = !!this.previewUrl && this.previewVisible;
    const shouldShowSpinner = !!this.spinnerVisible && !!spinner;
    const shouldShowUnmute = !!this.unmuteOptions; // actual muted check is applied in updateUnmuteOverlay()
    if (preview) preview.style.display = shouldShowPreview ? 'block' : 'none';
    if (spinner) spinner.style.display = shouldShowSpinner ? 'block' : 'none';
    if (unmute) unmute.style.display = shouldShowUnmute ? (unmute.style.display || 'block') : 'none';
    root.style.pointerEvents = (unmute && unmute.style.display !== 'none') ? 'auto' : 'none';
    Array.from(root.children).forEach((el) => { if (el === preview || el === spinner || el === unmute) return; (el as HTMLElement).style.display = 'none'; });
  }

  private ensureVendorOverlaysHidden() {
    const container = this.getContainer(); if (!container) return;
    this.hideVendorOverlaysIn(container);
    if (!this.vendorObserver) {
      this.vendorObserver = new MutationObserver((records) => { for (const r of records) r.addedNodes.forEach((n) => { if (n instanceof HTMLElement) this.hideVendorOverlaysIn(n); }); });
      try { this.vendorObserver.observe(container, { childList: true, subtree: true }); } catch {}
    }
    this.injectVendorHideStyle();
  }
  private hideVendorOverlaysIn(root: HTMLElement) {
    const selectors = [
      '[aria-label*="unmute" i]', '[aria-label*="play" i]','[class*="unmute" i]:not(.uvc-player-unmute):not(.uvc-player-unmute *)','[class*="center-play" i]','[class*="center_play" i]','[class*="play-icon" i]','[class*="play_button" i]','[class*="play-button" i]','[class*="big-play" i]','[class*="centerbutton" i]','[data-title*="unmute" i]',
      // Hide common BytePlus/VePlayer overlays as before
      '.veplayer_center_status','.veplayer-center-status','.veplayer-error','.veplayer_error','.veplayer-error-panel','.veplayer_error_panel','.veplayer-mask',
      '.xgplayer-error','.xgplayer-toast','.xgplayer-error-panel','.xgplayer-start','.xgplayer-poster','xg-trigger .gradient','.xgplayer .trigger .gradient','.trigger .gradient','[class*="spinner" i]','[class*="loading" i]','[class*="loader" i]','[class*="progress" i]','[class*="error" i]','[class*="timeout" i]','.unmute:not(.uvc-player-unmute):not(.uvc-player-unmute *)'
    ].join(',');
    const candidates = root.querySelectorAll<HTMLElement>(selectors);
    candidates.forEach((el) => { if (el.closest('.uvc-player-unmute')) return; el.style.display = 'none'; el.style.visibility = 'hidden'; el.style.pointerEvents = 'none'; });
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT); let node: Node | null;
    while ((node = walker.nextNode())) {
      const el = node as HTMLElement; const txt = (el.innerText || '').trim().toLowerCase(); if (!txt) continue; if (el.closest('.uvc-player-unmute')) continue;
      if (txt.includes('click to unmute') || txt === 'unmute' || /unmute/.test(txt)) { el.style.display = 'none'; el.style.visibility = 'hidden'; el.style.pointerEvents = 'none'; }
    }
  }
  private injectVendorHideStyle() {
    const id = 'uvc-vendor-unmute-hide-style'; if (document.getElementById(id)) return;
    const style = document.createElement('style'); style.id = id; style.textContent = `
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
      /* Hide common BytePlus/VePlayer overlays */
      .uvc-hide-vendor-overlays .veplayer_center_status,
      .uvc-hide-vendor-overlays .veplayer-center-status,
      .uvc-hide-vendor-overlays .veplayer-error,
      .uvc-hide-vendor-overlays .veplayer_error,
      .uvc-hide-vendor-overlays .veplayer-error-panel,
      .uvc-hide-vendor-overlays .veplayer_error_panel,
      .uvc-hide-vendor-overlays .veplayer-mask,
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
      .uvc-hide-vendor-overlays xg-trigger .gradient,
      .uvc-hide-vendor-overlays .xgplayer .trigger .gradient,
      .uvc-hide-vendor-overlays .trigger .gradient {
        display: none !important; visibility: hidden !important; pointer-events: none !important;
      }
      .uvc-player-overlay { display: block !important; visibility: visible !important; }
    `; document.head.appendChild(style);
  }
  private buildDefaultUnmuteContent(): { btn: HTMLButtonElement; help: HTMLDivElement } {
    const btn = document.createElement('button'); btn.type = 'button'; btn.setAttribute('aria-label', 'Tap to unmute');
    Object.assign(btn.style, { appearance: 'none', border: 'none', background: 'transparent', color: '#fff', width: 'auto', height: 'auto', padding: '0', borderRadius: '0', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', filter: 'drop-shadow(0 0 4px rgba(0,0,0,0.8)) drop-shadow(0 0 2px rgba(0,0,0,0.6))' } as Partial<CSSStyleDeclaration>);
    // Inline SVG avoids bundling issues in demo/build outputs
    btn.innerHTML = `
      <svg width="56" height="56" viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
        <circle cx="28" cy="28" r="27" fill="rgba(0,0,0,0.45)" stroke="rgba(255,255,255,0.65)" />
        <path d="M24 20l-6 5H14v6h4l6 5V20z" fill="#fff"/>
        <path d="M32.5 22.5c2.2 2.2 2.2 8.8 0 11" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
        <path d="M36 19c4.2 4.2 4.2 15.8 0 20" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
      </svg>`;
    btn.addEventListener('click', () => { this.markUserUnmute(); this.onUnmute(); });
    const help = document.createElement('div'); help.className = 'uvc-player-unmute-sub'; Object.assign(help.style, { marginTop: '8px', color: 'rgba(255,255,255,0.9)', fontSize: '12px', textShadow: '0 1px 2px rgba(0,0,0,0.5)' } as Partial<CSSStyleDeclaration>); help.textContent = '';
    return { btn, help };
  }
}
