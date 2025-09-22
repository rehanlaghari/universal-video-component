/**
 * Lightweight utilities for detecting the first painted video frame.
 *
 * The tracker uses a layered strategy to confirm a real, on‑screen frame:
 * 1) requestVideoFrameCallback (rvfc) when supported — closest to "first paint".
 * 2) Meaningful media events (playing/timeupdate/seeked) — indicate motion.
 * 3) getVideoPlaybackQuality().totalVideoFrames and currentTime — conservative checks.
 * 4) Polling every 300ms as a last resort to avoid missing edge cases.
 *
 * Design notes:
 * - We intentionally avoid early events like loadeddata/canplay because they
 *   can fire before the first painted frame.
 * - The API returns a handle with a promise and helpers to cancel or force
 *   success early when engines emit reliable signals (e.g., engine:playing).
 */

/** Outcome of first‑frame tracking. */
export type FirstFrameResult =
  | { status: 'success'; elapsed: number }
  | { status: 'timeout' }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

/**
 * Handle returned by trackFirstFrame().
 *
 * - startedAt: monotonic timestamp captured at tracker creation.
 * - promise: resolves with FirstFrameResult.
 * - cancel(): resolves the promise with { status: 'cancelled' } and cleans up.
 * - succeed(): forces success immediately (useful when you accept engine events
 *   like engine:playing as sufficiently reliable in your environment).
 */
export type FirstFrameHandle = {
  startedAt: number;
  start: () => void;
  promise: Promise<FirstFrameResult>;
  // Cancel tracking (resolves to { status: 'cancelled' })
  cancel: () => void;
  // Force success immediately (used when engines emit reliable 'playing')
  succeed: () => void;
};

/** Monotonic clock helper; falls back to Date.now() in unusual environments. */
const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

/**
 * Media events that typically imply motion or an actively rendering pipeline.
 * We purposefully exclude 'loadeddata'/'canplay' as they often precede the
 * actual first painted frame.
 */
const FIRST_FRAME_EVENTS: ReadonlyArray<keyof HTMLVideoElementEventMap> = [
  'playing',
  'timeupdate',
  'seeked',
] as const;

/**
 * Conservative test that a frame is visually ready.
 *
 * Conditions:
 * - readyState >= HAVE_CURRENT_DATA, and
 * - either currentTime advanced (> 0) or Quality API reports totalVideoFrames > 0.
 *
 * We wrap in try/catch to survive vendors that gate or omit Quality APIs.
 */
function hasPaintedFrame(video: HTMLVideoElement): boolean {
  try {
    const q = (video as any)?.getVideoPlaybackQuality?.();
    const frames = q && typeof q.totalVideoFrames === 'number' ? q.totalVideoFrames : undefined;
    const hasFrames = typeof frames === 'number' && frames > 0;
    return video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && (video.currentTime > 0 || hasFrames);
  } catch {
    return video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.currentTime > 0;
  }
}

/**
 * Track the time to first painted frame for the first <video> element found
 * inside the provided container.
 *
 * How it works
 * - Listens for meaningful media events (playing/timeupdate/seeked) that imply motion.
 * - Registers requestVideoFrameCallback (rvfc) when available to detect the
 *   earliest painted frame.
 * - Polls conservatively every ~300ms as a safety net.
 * - Uses a MutationObserver to attach to videos added to the container later.
 *
 * Parameters
 * - container: HTMLElement that will host or already contains a <video>.
 * - timeoutMs: optional timeout (default 15000ms). On expiry, resolves with
 *   { status: 'timeout' }.
 *
 * Returns
 * - FirstFrameHandle with:
 *   - startedAt: monotonic timestamp from creation time.
 *   - promise: resolves to FirstFrameResult.
 *   - cancel(): resolves as { status: 'cancelled' } and cleans up listeners.
 *   - succeed(): forces a "success" with elapsed duration immediately.
 *
 * Notes
 * - Multiple videos: the observer attaches to the first <video> encountered.
 * - SmartPlay/autoplay: callers may call `succeed()` if they treat certain
 *   engine events as sufficiently authoritative; otherwise the tracker will
 *   resolve when visual criteria are met.
 */
export function trackFirstFrame(container: HTMLElement, timeoutMs = 15000): FirstFrameHandle {
  const startedAt = now();
  let finished = false;
  let resolveFn: (r: FirstFrameResult) => void = () => {};
  const cleanups: Array<() => void> = [];
  const seen = new WeakSet<HTMLVideoElement>();
  let timeoutId: number | undefined;
  let observer: MutationObserver | undefined;

  const addCleanup = (fn: () => void) => cleanups.push(fn);
  const cleanupAll = () => {
    try { observer?.disconnect(); } catch {}
    while (cleanups.length) { const fn = cleanups.pop(); try { fn?.(); } catch {} }
    if (timeoutId) { try { window.clearTimeout(timeoutId); } catch {} timeoutId = undefined; }
  };
  const finish = (r: FirstFrameResult) => {
    if (finished) return;
    finished = true;
    cleanupAll();
    // Debug: log completion for diagnostics/testing
    try {
      const elapsed = r.status === 'success' ? r.elapsed : (now() - startedAt);
      // eslint-disable-next-line no-console
      console.log('[UVC Perf] trackFirstFrame finished:', r.status, `${elapsed.toFixed(1)}ms`);
    } catch {}
    resolveFn(r);
  };
  const succeed = () => finish({ status: 'success', elapsed: now() - startedAt });

  const attachToVideo = (video: HTMLVideoElement | null | undefined) => {
    if (!video || finished || seen.has(video)) return;
    seen.add(video);

    const check = () => { if (hasPaintedFrame(video)) succeed(); };

    // 1) Rely on meaningful media events (avoid canplay/loadeddata here)
    for (const ev of FIRST_FRAME_EVENTS) {
      try { video.addEventListener(ev, check as any, { once: true } as AddEventListenerOptions); } catch {}
      addCleanup(() => { try { video.removeEventListener(ev, check as any); } catch {} });
    }

    // 2) Prefer requestVideoFrameCallback for first painted frame
    try {
      const anyV: any = video as any;
      if (typeof anyV.requestVideoFrameCallback === 'function') {
        const id = anyV.requestVideoFrameCallback(() => succeed());
        addCleanup(() => { try { anyV.cancelVideoFrameCallback?.(id); } catch {} });
      }
    } catch {}

    // 3) Poll as a last resort
    const pollId = window.setInterval(check, 300) as unknown as number;
    addCleanup(() => { try { window.clearInterval(pollId); } catch {} });

    // 4) If it already meets criteria, resolve immediately
    check();
  };

  const start = () => {
    // Observe DOM for <video> additions and attach listeners
    const inspectNode = (n: Node) => {
      if (n instanceof HTMLVideoElement) attachToVideo(n);
      else if (n instanceof HTMLElement) n.querySelectorAll('video').forEach((vv) => attachToVideo(vv));
    };
    try {
      observer = new MutationObserver((recs) => recs.forEach((r) => r.addedNodes.forEach(inspectNode)));
      observer.observe(container, { childList: true, subtree: true });
    } catch {}
    try {
      container.querySelectorAll('video').forEach((vv) => attachToVideo(vv));
    } catch {}

    if (timeoutMs > 0) {
      timeoutId = window.setTimeout(() => finish({ status: 'timeout' }), timeoutMs) as unknown as number;
    }
  };

  const promise = new Promise<FirstFrameResult>((resolve) => { resolveFn = resolve; });
  return {
    start,
    startedAt,
    promise,
    cancel: () => finish({ status: 'cancelled' }),
    succeed,
  };
}
