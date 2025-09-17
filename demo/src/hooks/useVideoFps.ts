import { useEffect, useRef, useState } from 'react';

function getDecodedFrames(video: HTMLVideoElement): number | undefined {
  try {
    const anyV: any = video as any;
    if (typeof video.getVideoPlaybackQuality === 'function') {
      const q = (video as any).getVideoPlaybackQuality();
      if (q && typeof q.totalVideoFrames === 'number') return q.totalVideoFrames as number;
    }
    if (typeof anyV?.webkitDecodedFrameCount === 'number') return anyV.webkitDecodedFrameCount as number;
    if (typeof anyV?.msDecodedFrameCount === 'number') return anyV.msDecodedFrameCount as number;
  } catch {}
  return undefined;
}

export function useVideoFps(containerRef: React.RefObject<HTMLElement | null>, status: string) {
  const [fps, setFps] = useState<number | null>(null);
  const stopRef = useRef<() => void>(() => {});

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    let rafId = 0;
    let intervalId: any;
    let frameCount = 0;
    let observedVideo: HTMLVideoElement | null = null;
    let mo: MutationObserver | null = null;

    const attachToVideo = (video: HTMLVideoElement) => {
      observedVideo = video;
      // Prefer requestVideoFrameCallback
      const anyV: any = video as any;
      if (typeof anyV.requestVideoFrameCallback === 'function') {
        const rvfc = anyV.requestVideoFrameCallback.bind(video);
        const cancel = anyV.cancelVideoFrameCallback?.bind(video);
        let handle: number;
        const loop = () => {
          handle = rvfc(() => {
            frameCount++;
            loop();
          });
        };
        loop();
        intervalId = window.setInterval(() => {
          setFps(frameCount);
          frameCount = 0;
        }, 1000);
        cleanup = () => {
          if (cancel && handle) cancel(handle);
        };
        return;
      }

      // Fallback to decoded frame counters
      let last = getDecodedFrames(video);
      if (typeof last === 'number') {
        intervalId = window.setInterval(() => {
          const now = getDecodedFrames(video);
          if (typeof now === 'number') {
            const diff = Math.max(0, now - (last as number));
            setFps(diff);
            last = now;
          } else {
            // metric disappeared; mark as unavailable
            setFps(null);
          }
        }, 1000);
        cleanup = () => {};
      } else {
        // No reliable FPS metrics available on this platform/path (e.g., canvas-based soft decoding)
        setFps(null);
        cleanup = () => {};
      }
    };

    const findVideo = (root: HTMLElement | null): HTMLVideoElement | null => {
      if (!root) return null;
      const v = root.querySelector('video');
      return v as HTMLVideoElement | null;
    };

    const start = () => {
      const root = containerRef.current as HTMLElement | null;
      const v = findVideo(root);
      if (v) attachToVideo(v);
      else if (root) {
        mo = new MutationObserver((recs) => {
          for (const r of recs) {
            r.addedNodes.forEach((n) => {
              if (n instanceof HTMLVideoElement) {
                attachToVideo(n);
              } else if (n instanceof HTMLElement) {
                const found = n.querySelector('video');
                if (found) attachToVideo(found as HTMLVideoElement);
              }
            });
          }
        });
        try { mo.observe(root, { childList: true, subtree: true }); } catch {}
      }
    };

    // Start only when playing
    if (status === 'playing') {
      start();
      stopRef.current = () => {
        try { window.clearInterval(intervalId); } catch {}
        if (cleanup) cleanup();
        if (mo) { try { mo.disconnect(); } catch {} mo = null; }
        if (rafId) cancelAnimationFrame(rafId);
      };
    } else {
      // stop and reset when not playing
      stopRef.current?.();
      setFps(null);
    }

    return () => {
      stopRef.current?.();
      setFps(null);
    };
  }, [containerRef, status]);

  return fps;
}
