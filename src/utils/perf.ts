export type FirstFrameResult =
  | { status: 'success'; elapsed: number }
  | { status: 'timeout' }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

export type FirstFrameHandle = {
  startedAt: number;
  promise: Promise<FirstFrameResult>;
  cancel: () => void;
};

export function trackFirstFrame(container: HTMLElement, timeoutMs = 15000): FirstFrameHandle {
  const startedAt = performance.now();
  let finished = false;
  let resolveFn: (r: FirstFrameResult) => void = () => {};
  const cleanups: Array<() => void> = [];
  const seen = new WeakSet<HTMLVideoElement>();
  let timeoutId: ReturnType<typeof window.setTimeout> | undefined;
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
  const attach = (v: HTMLVideoElement | null | undefined) => {
    if (!v || finished || seen.has(v)) return;
    seen.add(v);
    const p = () => onFirst();
    v.addEventListener('playing', p, { once: true });
    v.addEventListener('loadeddata', p, { once: true });
    v.addEventListener('timeupdate', p, { once: true });
    cleanups.push(() => {
      v.removeEventListener('playing', p);
      v.removeEventListener('loadeddata', p);
      v.removeEventListener('timeupdate', p);
    });
    if (v.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && (!v.paused || v.currentTime > 0)) onFirst();
  };
  const inspect = (n: Node) => {
    if (n instanceof HTMLVideoElement) attach(n);
    else if (n instanceof HTMLElement) n.querySelectorAll('video').forEach((vv) => attach(vv));
  };
  observer = new MutationObserver((recs) => recs.forEach((r) => r.addedNodes.forEach(inspect)));
  observer.observe(container, { childList: true, subtree: true });
  container.querySelectorAll('video').forEach((vv) => attach(vv));
  if (timeoutMs > 0) timeoutId = window.setTimeout(() => finish({ status: 'timeout' }), timeoutMs);
  const promise = new Promise<FirstFrameResult>((resolve) => { resolveFn = resolve; });
  return { startedAt, promise, cancel: () => finish({ status: 'cancelled' }) };
}

