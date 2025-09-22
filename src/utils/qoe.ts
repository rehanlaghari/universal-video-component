/** Map of error codes to observed counts within the current bucket. */
export type FatalCounts = Record<string, number>;

// Removed live QoE snapshot; we aggregate directly into buckets only.

/**
 * Aggregated QoE payload emitted periodically (and on bucket rollover).
 * The facade surfaces this via telemetry events with type 'qoe:bucket'.
 */
export interface QoEBucketPayload {
  bucket_start_epoch_ms: number;

  platform: 'mb';
  player_version: string;

  watch_time_s: number;

  fps_ms_gt20: number;
  fps_ms_15_20: number;
  fps_ms_10_15: number;
  fps_ms_5_10: number;
  fps_ms_0_5: number;

  dropped_frames: number;
  num_of_errors: number;

  rebuffer_ms: number;
  rebuffer_count: number;

  num_of_sessions: number;
  buffer_time_ms_per_session: number;

  has_watch?: boolean;
}

/** Default aggregation window (ms). */
const BUCKET_MS = 300_000; // 5 minutes

/**
 * QoETracker
 *
 * Aggregates coarse playback quality metrics per fixed window (5 minutes by
 * default). It attaches to the first <video> within a container and samples
 * once per second, producing `qoe:bucket` telemetry with watch time, stalls,
 * fps time distribution, and error counts.
 */
export class QoETracker {
  private container: HTMLElement;
  private onBucket?: (payload: QoEBucketPayload) => void;
  private video: HTMLVideoElement | null = null;
  private observer: MutationObserver | null = null;
  private changed = false; // no-op now; kept minimally for stability
  private playingSince: number | null = null;
  private stallSince: number | null = null;
  private fatalCounts: FatalCounts = {};
  private errorCount = 0;

  // bucket state
  private playerVersion: string = '2.0.0';
  private lastWallMs: number = Date.now();
  private lastPerfMs: number = performance.now();
  private bucketStart: number = Math.floor(Date.now() / BUCKET_MS) * BUCKET_MS;
  private bucket = this.emptyBucket(this.bucketStart);
  private lastVideoFrames: number | null = null;
  private lastDroppedFrames: number | null = null;
  private lastProgressEmitWall: number = 0;
  private samplerId: number | null = null;
  private sampleTick = () => this.sampleSecond();
  private paused = false;

  /**
   * Create a QoE tracker bound to a player container. It finds/attaches to the
   * first <video> element inside the container and samples once per second.
   * @param container Engine DOM container to observe for a <video> element.
   * @param onBucket Callback invoked with incremental and rollover payloads.
   */
  constructor(container: HTMLElement, onBucket?: (payload: QoEBucketPayload) => void) {
    this.container = container;
    this.onBucket = onBucket;
  }

  // Rebind to a new container without resetting aggregation state
  /** Rebind to a new container without resetting aggregation state. */
  rebindContainer(container: HTMLElement) {
    if (this.container === container) return;
    try { if (this.observer) { this.observer.disconnect(); } } catch {}
    this.observer = null;
    this.detachVideo();
    this.container = container;
    this.attachVideo();
  }

  /** Start sampling once per second and (re)attach to the current <video>. */
  start() {
    // If already running, just ensure we're attached to the current video
    if (this.samplerId != null) {
      this.attachVideo();
      return;
    }
    this.attachVideo();
    // Initialize time anchors and start fixed-interval sampler once
    this.lastWallMs = Date.now();
    this.lastPerfMs = performance.now();
    this.lastProgressEmitWall = this.lastWallMs;
    this.samplerId = window.setInterval(this.sampleTick, 1000) as unknown as number;
    this.paused = false;
  }

  /** Stop sampling and detach listeners; preserves accumulated state. */
  stop(): void {
    if (this.observer) { try { this.observer.disconnect(); } catch {} this.observer = null; }
    if (this.samplerId != null) { try { window.clearInterval(this.samplerId); } catch {} this.samplerId = null; }
    this.detachVideo();
    this.paused = false;
  }

  /** Temporarily pause sampling without detaching the current video. */
  pause(): void {
    if (this.samplerId != null) { try { window.clearInterval(this.samplerId); } catch {} this.samplerId = null; }
    this.paused = true;
  }
  /** Resume sampling after a pause; resets time anchors to avoid large deltas. */
  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    this.lastWallMs = Date.now();
    this.lastPerfMs = performance.now();
    this.lastProgressEmitWall = this.lastWallMs;
    if (this.samplerId == null) this.samplerId = window.setInterval(this.sampleTick, 1000) as unknown as number;
  }

  /** Increment fatal/error counters for the current bucket. */
  recordError(code: string) {
    const k = (code || 'unknown').toLowerCase();
    this.fatalCounts[k] = (this.fatalCounts[k] || 0) + 1;
    this.errorCount++;
  }

  /** Update mutable metadata fields stored in outgoing payloads. */
  setMeta(meta: { player_version?: string }) { if (meta.player_version) this.playerVersion = meta.player_version; }

  // Internal
  /** Find the first <video> in the container and attach listeners. */
  private attachVideo() {
    const found = this.container.querySelector('video');
    if (found instanceof HTMLVideoElement) {
      this.bindTo(found);
    }
    // Always observe for future video replacements/additions/removals
    if (this.observer) { try { this.observer.disconnect(); } catch {} }
    this.observer = new MutationObserver((_records) => {
      // Pick the first available video in the container
      const v = this.container.querySelector('video');
      if (v && v instanceof HTMLVideoElement) {
        if (this.video !== v) this.bindTo(v);
      } else {
        // If current video was removed, clear reference so we can bind next time
        if (this.video && !this.container.contains(this.video)) {
          this.unbindFrom(this.video);
          this.video = null;
        }
      }
    });
    try { this.observer.observe(this.container, { childList: true, subtree: true }); } catch {}
  }

  /** Remove listeners from the current <video> (if any). */
  private detachVideo() { if (this.video) this.unbindFrom(this.video); this.video = null; }

  /** Bind playback/stall listeners and initialize counters for a <video>. */
  private bindTo(v: HTMLVideoElement) {
    if (this.video === v) return;
    if (this.video) this.unbindFrom(this.video);
    this.video = v;
    const onPlaying = () => {
      // close any stall window
      if (this.stallSince != null) { this.stallSince = null; }
      // open playing window if not already; count a new session
      if (this.playingSince == null) { this.playingSince = performance.now(); this.bucket.num_of_sessions += 1; }
    };
    const onPauseOrEnd = () => {
      if (this.playingSince != null) { this.playingSince = null; }
      if (this.stallSince != null) { this.stallSince = null; }
    };
    const onWaiting = () => {
      // start stall if not already in one and we're effectively playing
      if (this.stallSince == null) { this.stallSince = performance.now(); }
      // rebuffer count increments in current bucket
      this.bucket.rebuffer_count += 1;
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

  /** Remove previously attached listeners from a <video>. */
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

  // No live snapshot path; only bucketed aggregation.

  // --- bucket sampling ---
  /** Create a zeroed bucket with the given start time. */
  private emptyBucket(start: number): QoEBucketPayload {
    return {
      bucket_start_epoch_ms: start,
      platform: 'mb',
      player_version: this.playerVersion,
      watch_time_s: 0,
      fps_ms_gt20: 0,
      fps_ms_15_20: 0,
      fps_ms_10_15: 0,
      fps_ms_5_10: 0,
      fps_ms_0_5: 0,
      dropped_frames: 0,
      num_of_errors: 0,
      rebuffer_ms: 0,
      rebuffer_count: 0,
      num_of_sessions: 0,
      buffer_time_ms_per_session: 0,
      has_watch: false,
    };
  }

  /** Sample one second worth of playback and allocate into the active bucket. */
  private sampleSecond() {
    if (this.paused) return;
    const nowWall = Date.now();
    const nowPerf = performance.now();
    const intervalWall = nowWall - this.lastWallMs;
    const intervalPerf = nowPerf - this.lastPerfMs;
    const v = this.video;
    const eligible = v ? (!v.paused && !v.ended && v.playbackRate > 0) : false;
    const stalling = this.stallSince != null;
    const playing = eligible && !stalling;

    // FPS / drops via quality API if available
    let renderedDelta = 0;
    let droppedDelta = 0;
    try {
      const q = (v as any)?.getVideoPlaybackQuality?.();
      if (q && typeof q.totalVideoFrames === 'number') {
        const total = q.totalVideoFrames | 0;
        const dropped = (q.droppedVideoFrames | 0);
        if (this.lastVideoFrames != null) renderedDelta = Math.max(0, total - this.lastVideoFrames);
        if (this.lastDroppedFrames != null) droppedDelta = Math.max(0, dropped - this.lastDroppedFrames);
        this.lastVideoFrames = total;
        this.lastDroppedFrames = dropped;
      }
    } catch {}

    // classify fps for this interval
    const sec = Math.max(0.001, intervalPerf / 1000);
    const fps = renderedDelta / sec;
    const classify = (ms: number) => {
      if (!playing) return; // allocate only while actually playing
      if (fps > 20) this.bucket.fps_ms_gt20 += ms;
      else if (fps > 15) this.bucket.fps_ms_15_20 += ms;
      else if (fps > 10) this.bucket.fps_ms_10_15 += ms;
      else if (fps > 5) this.bucket.fps_ms_5_10 += ms;
      else this.bucket.fps_ms_0_5 += ms;
    };

    const allocate = (wallMs: number, perfMs: number) => {
      // handle bucket crossings
      let remainingWall = wallMs;
      let remainingPerf = perfMs;
      let curStart = this.lastWallMs;
      while (remainingWall > 0) {
        const curEnd = Math.floor(curStart / BUCKET_MS) * BUCKET_MS + BUCKET_MS;
        const spanWall = Math.min(remainingWall, curEnd - curStart);
        const ratio = spanWall / wallMs;
        const spanPerf = remainingPerf * ratio;
        // allocate playing/rebuffer ms
        const playingMs = playing ? spanPerf : 0;
        const stallMs = stalling ? spanPerf : 0;
        this.bucket.watch_time_s += (playingMs / 1000);
        this.bucket.rebuffer_ms += stallMs;
        if (playing) this.bucket.has_watch = true;
        // fps buckets
        classify(spanPerf);
        // dropped frames while playing
        if (playing && droppedDelta > 0) this.bucket.dropped_frames += droppedDelta;
        // errors (since last sec)
        if (this.errorCount > 0) { this.bucket.num_of_errors += this.errorCount; this.errorCount = 0; }

        // advance
        remainingWall -= spanWall;
        remainingPerf -= spanPerf;
        curStart += spanWall;
        // finalize bucket
        if (curStart % BUCKET_MS === 0 && this.onBucket) {
          try {
            const sessions = Math.max(1, this.bucket.num_of_sessions);
            this.bucket.buffer_time_ms_per_session = this.bucket.rebuffer_ms / sessions;
            this.onBucket(this.bucket);
          } catch {}
          this.bucketStart = curStart;
          this.bucket = this.emptyBucket(this.bucketStart);
          }
      }
    };

    allocate(intervalWall, intervalPerf);

    this.lastWallMs = nowWall;
    this.lastPerfMs = nowPerf;

    // Emit progress every ~5 seconds so UI can update continuously
    if (this.onBucket && nowWall - this.lastProgressEmitWall >= 5000) {
      this.lastProgressEmitWall = nowWall;
      try {
        const sessions = Math.max(1, this.bucket.num_of_sessions || 0);
        const payload = { ...this.bucket, buffer_time_ms_per_session: this.bucket.rebuffer_ms / sessions } as QoEBucketPayload;
        this.onBucket(payload);
      } catch {}
    }
  }
}
