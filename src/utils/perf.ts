export type FirstFrameResult =
  | { status: 'success'; elapsed: number }
  | { status: 'timeout' }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

export type FirstFrameHandle = {
  startedAt: number;
  promise: Promise<FirstFrameResult>;
  cancel: () => void;
  // Force success immediately; used when engines emit a reliable 'playing' event
  succeed: () => void;
};

export function trackFirstFrame(container: HTMLElement, timeoutMs = 15000): FirstFrameHandle {
  const startedAt = performance.now();
  let finished = false;
  let resolveFn: (r: FirstFrameResult) => void = () => {};
  const cleanups: Array<() => void> = [];
  const seen = new WeakSet<HTMLVideoElement>();
  let timeoutId: number | undefined;
  let observer: MutationObserver | undefined;

  const cleanup = () => {
    observer?.disconnect();
    cleanups.splice(0).forEach((fn) => { try { fn(); } catch {} });
    if (timeoutId) window.clearTimeout(timeoutId);
  };
  const finish = (r: FirstFrameResult) => {
    if (finished) return;
    finished = true;
    cleanup();
    resolveFn(r);
  };
  const onFirst = () => finish({ status: 'success', elapsed: performance.now() - startedAt });
  const meetVisualCriteria = (v: HTMLVideoElement): boolean => {
    try {
      const q = (v as any)?.getVideoPlaybackQuality?.();
      const frames = q && typeof q.totalVideoFrames === 'number' ? q.totalVideoFrames : undefined;
      return (
        v.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
        (v.currentTime > 0 || (typeof frames === 'number' && frames > 0))
      );
    } catch { return v.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && v.currentTime > 0; }
  };
  const attach = (v: HTMLVideoElement | null | undefined) => {
    if (!v || finished || seen.has(v)) return;
    seen.add(v);
    const maybeFirst = () => { if (meetVisualCriteria(v)) onFirst(); };
    // Only react to events that imply motion or active rendering; avoid early metadata/canplay
    const events: Array<keyof HTMLVideoElementEventMap> = ['playing', 'timeupdate', 'seeked'];
    for (const ev of events) v.addEventListener(ev as any, maybeFirst, { once: true });
    // Prefer requestVideoFrameCallback when available to detect first painted frame
    try {
      const anyV: any = v as any;
      if (typeof anyV.requestVideoFrameCallback === 'function') {
        const id = anyV.requestVideoFrameCallback(() => onFirst());
        cleanups.push(() => { try { anyV.cancelVideoFrameCallback?.(id); } catch {} });
      }
    } catch {}
    // Poll as a last resort: if currentTime advances or readyState indicates data is present
    const pollId = window.setInterval(() => {
      try { if (meetVisualCriteria(v)) onFirst(); } catch {}
    }, 300) as unknown as number;
    cleanups.push(() => {
      for (const ev of events) { try { v.removeEventListener(ev as any, maybeFirst); } catch {} }
      try { window.clearInterval(pollId); } catch {}
    });
    if (meetVisualCriteria(v)) onFirst();
  };
  const inspect = (n: Node) => {
    if (n instanceof HTMLVideoElement) attach(n);
    else if (n instanceof HTMLElement) n.querySelectorAll('video').forEach((vv) => attach(vv));
  };
  observer = new MutationObserver((recs) => recs.forEach((r) => r.addedNodes.forEach(inspect)));
  observer.observe(container, { childList: true, subtree: true });
  container.querySelectorAll('video').forEach((vv) => attach(vv));
  if (timeoutMs > 0) timeoutId = window.setTimeout(() => finish({ status: 'timeout' }), timeoutMs) as unknown as number;
  const promise = new Promise<FirstFrameResult>((resolve) => { resolveFn = resolve; });
  return {
    startedAt,
    promise,
    cancel: () => finish({ status: 'cancelled' }),
    succeed: () => onFirst(),
  };
}
