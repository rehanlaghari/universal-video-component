// Outcome of first‑frame tracking
export type FirstFrameResult =
  | { status: 'success'; elapsed: number }
  | { status: 'timeout' }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

// Handle returned by trackFirstFrame()
export type FirstFrameHandle = {
  startedAt: number;
  promise: Promise<FirstFrameResult>;
  // Cancel tracking (resolves to { status: 'cancelled' })
  cancel: () => void;
  // Force success immediately (used when engines emit reliable 'playing')
  succeed: () => void;
};

// Monotonic clock helper
const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

// Events that typically imply motion or a painted frame
const FIRST_FRAME_EVENTS: ReadonlyArray<keyof HTMLVideoElementEventMap> = [
  'playing',
  'timeupdate',
  'seeked',
] as const;

// Conservative test that a frame is visually ready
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

  // Observe DOM for <video> additions and attach listeners
  const inspectNode = (n: Node) => {
    if (n instanceof HTMLVideoElement) attachToVideo(n);
    else if (n instanceof HTMLElement) n.querySelectorAll('video').forEach((vv) => attachToVideo(vv));
  };
  try {
    observer = new MutationObserver((recs) => recs.forEach((r) => r.addedNodes.forEach(inspectNode)));
    observer.observe(container, { childList: true, subtree: true });
  } catch {}
  try { container.querySelectorAll('video').forEach((vv) => attachToVideo(vv)); } catch {}

  if (timeoutMs > 0) {
    timeoutId = window.setTimeout(() => finish({ status: 'timeout' }), timeoutMs) as unknown as number;
  }

  const promise = new Promise<FirstFrameResult>((resolve) => { resolveFn = resolve; });

  return {
    startedAt,
    promise,
    cancel: () => finish({ status: 'cancelled' }),
    succeed,
  };
}
