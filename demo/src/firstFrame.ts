export type FirstFrameTrackerResult =
  | { status: 'success'; elapsed: number }
  | { status: 'timeout' }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

export type FirstFrameTracker = {
  startedAt: number;
  promise: Promise<FirstFrameTrackerResult>;
  cancel: () => void;
};

export function createFirstFrameTracker(container: HTMLElement, timeoutMs = 15000): FirstFrameTracker {
  const startedAt = performance.now();
  let finished = false;
  let resolveFn: (result: FirstFrameTrackerResult) => void = () => {};
  const cleanups: Array<() => void> = [];
  const seen = new WeakSet<HTMLVideoElement>();
  let timeoutId: ReturnType<typeof window.setTimeout> | undefined;
  let observer: MutationObserver | undefined;

  const cleanupAll = () => {
    observer?.disconnect();
    cleanups.splice(0).forEach((fn) => {
      try { fn(); } catch {}
    });
    if (timeoutId) window.clearTimeout(timeoutId);
  };

  const finish = (result: FirstFrameTrackerResult) => {
    if (finished) return;
    finished = true;
    cleanupAll();
    resolveFn(result);
  };

  const handleFirstFrame = () => {
    finish({ status: 'success', elapsed: performance.now() - startedAt });
  };

  const attachToVideo = (video: HTMLVideoElement | null | undefined) => {
    if (!video || finished || seen.has(video)) return;
    seen.add(video);

    const onPlaying = () => handleFirstFrame();
    const onLoadedData = () => handleFirstFrame();
    const onTimeUpdate = () => handleFirstFrame();

    video.addEventListener('playing', onPlaying, { once: true });
    video.addEventListener('loadeddata', onLoadedData, { once: true });
    video.addEventListener('timeupdate', onTimeUpdate, { once: true });

    cleanups.push(() => {
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('loadeddata', onLoadedData);
      video.removeEventListener('timeupdate', onTimeUpdate);
    });

    if (
      video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
      (!video.paused || video.currentTime > 0)
    ) {
      handleFirstFrame();
    }
  };

  const inspectNode = (node: Node) => {
    if (finished) return;
    if (node instanceof HTMLVideoElement) {
      attachToVideo(node);
      return;
    }
    if (node instanceof HTMLElement) {
      node.querySelectorAll('video').forEach((vid) => attachToVideo(vid));
    }
  };

  observer = new MutationObserver((records) => {
    records.forEach((record) => {
      record.addedNodes.forEach((node) => inspectNode(node));
    });
  });
  observer.observe(container, { childList: true, subtree: true });
  container.querySelectorAll('video').forEach((vid) => attachToVideo(vid));

  if (timeoutMs > 0) timeoutId = window.setTimeout(() => finish({ status: 'timeout' }), timeoutMs);

  const promise = new Promise<FirstFrameTrackerResult>((resolve) => { resolveFn = resolve; });

  return { startedAt, promise, cancel: () => finish({ status: 'cancelled' }) };
}

