export type FatalCounts = Record<string, number>;

export type QoESnapshot = {
  join_time_ms?: number;
  live_latency_ms?: number;
  watch_time_s: number;
  stall_count: number;
  stall_time_ms: number;
  fatal_error_count: FatalCounts;
  rebuffer_ratio?: number;
  updatedAt: number;
};

export class QoETracker {
  private container: HTMLElement;
  private onUpdate: (snap: QoESnapshot) => void;
  private periodMs: number;
  private video: HTMLVideoElement | null = null;
  private observer: MutationObserver | null = null;
  private timerId: number | null = null;
  private changed = false;

  private joinTimeMs: number | undefined;
  private liveLatencyMs: number | undefined;
  private watchTimeMs = 0;
  private playingSince: number | null = null;
  private stallCount = 0;
  private stallTimeMs = 0;
  private stallSince: number | null = null;
  private fatalCounts: FatalCounts = {};

  constructor(container: HTMLElement, onUpdate: (snap: QoESnapshot) => void, periodMs = 60000) {
    this.container = container;
    this.onUpdate = onUpdate;
    this.periodMs = Math.max(5000, periodMs | 0);
  }

  start() {
    this.attachVideo();
    if (this.timerId == null) this.timerId = window.setInterval(() => this.tick(), this.periodMs) as unknown as number;
  }

  stop(): QoESnapshot {
    this.flushState();
    if (this.observer) { try { this.observer.disconnect(); } catch {} this.observer = null; }
    if (this.timerId != null) { try { window.clearInterval(this.timerId); } catch {} this.timerId = null; }
    this.detachVideo();
    return this.snapshot();
  }

  onFirstFrame(elapsedMs: number) { if (this.joinTimeMs == null) { this.joinTimeMs = Math.max(0, elapsedMs | 0); this.changed = true; } }

  recordError(code: string) {
    const k = (code || 'unknown').toLowerCase();
    this.fatalCounts[k] = (this.fatalCounts[k] || 0) + 1;
    this.changed = true;
  }

  getSnapshot(): QoESnapshot { this.flushState(); return this.snapshot(); }

  // Internal
  private attachVideo() {
    const found = this.container.querySelector('video');
    if (found instanceof HTMLVideoElement) {
      this.bindTo(found);
      return;
    }
    // Observe for future video additions
    this.observer = new MutationObserver((records) => {
      for (const r of records) {
        r.addedNodes.forEach((n) => {
          if (n instanceof HTMLVideoElement) this.bindTo(n);
          else if (n instanceof HTMLElement) n.querySelectorAll('video').forEach((v) => this.bindTo(v));
        });
      }
    });
    try { this.observer.observe(this.container, { childList: true, subtree: true }); } catch {}
  }

  private detachVideo() { if (this.video) this.unbindFrom(this.video); this.video = null; }

  private bindTo(v: HTMLVideoElement) {
    if (this.video === v) return;
    if (this.video) this.unbindFrom(this.video);
    this.video = v;
    const onPlaying = () => {
      // close any stall window
      if (this.stallSince != null) { this.stallTimeMs += performance.now() - this.stallSince; this.stallSince = null; this.changed = true; }
      // open playing window if not already
      if (this.playingSince == null) { this.playingSince = performance.now(); this.changed = true; }
    };
    const onPauseOrEnd = () => {
      if (this.playingSince != null) { this.watchTimeMs += performance.now() - this.playingSince; this.playingSince = null; this.changed = true; }
      // also close any stall window
      if (this.stallSince != null) { this.stallTimeMs += performance.now() - this.stallSince; this.stallSince = null; this.changed = true; }
    };
    const onWaiting = () => {
      // start stall if not already in one and we're effectively playing
      if (this.stallSince == null) { this.stallSince = performance.now(); this.stallCount++; this.changed = true; }
    };
    v.addEventListener('playing', onPlaying);
    v.addEventListener('pause', onPauseOrEnd);
    v.addEventListener('ended', onPauseOrEnd);
    v.addEventListener('waiting', onWaiting);
    v.addEventListener('stalled', onWaiting);
    (v as any).__qoe_listeners__ = { onPlaying, onPauseOrEnd, onWaiting };
    // If already in a playing state, account instantly
    if (!v.paused && v.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) onPlaying();
  }

  private unbindFrom(v: HTMLVideoElement) {
    const h = (v as any).__qoe_listeners__;
    if (h) {
      try { v.removeEventListener('playing', h.onPlaying); } catch {}
      try { v.removeEventListener('pause', h.onPauseOrEnd); } catch {}
      try { v.removeEventListener('ended', h.onPauseOrEnd); } catch {}
      try { v.removeEventListener('waiting', h.onWaiting); } catch {}
      try { v.removeEventListener('stalled', h.onWaiting); } catch {}
      (v as any).__qoe_listeners__ = undefined;
    }
  }

  private tick() {
    if (!this.changed) return;
    this.changed = false;
    this.flushState();
    this.onUpdate(this.snapshot());
  }

  private flushState() {
    const now = performance.now();
    if (this.playingSince != null) { this.watchTimeMs += now - this.playingSince; this.playingSince = now; }
    if (this.stallSince != null) { this.stallTimeMs += now - this.stallSince; this.stallSince = now; }
  }

  private snapshot(): QoESnapshot {
    const watch_time_s = this.watchTimeMs / 1000;
    const stall_time_ms = this.stallTimeMs;
    const rebuffer_ratio = watch_time_s > 0 ? stall_time_ms / (watch_time_s * 1000) : undefined;
    return {
      join_time_ms: this.joinTimeMs,
      live_latency_ms: this.liveLatencyMs,
      watch_time_s,
      stall_count: this.stallCount,
      stall_time_ms,
      fatal_error_count: { ...this.fatalCounts },
      rebuffer_ratio,
      updatedAt: Date.now(),
    };
  }
}

