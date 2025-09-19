let __cachedAutoplayAudioAllowedPromise: Promise<boolean> | null = null;
let __cachedAutoplayAudioAllowedValue: boolean | undefined = undefined; // sticky per document; true never downgrades

function withTimeout<T>(p: Promise<T>, ms: number, onTimeout: () => T): Promise<T> {
  return new Promise((resolve) => {
    let settled = false;
    const t = setTimeout(() => { if (!settled) { settled = true; resolve(onTimeout()); } }, ms);
    p.then((v) => { if (!settled) { settled = true; clearTimeout(t); resolve(v); } })
     .catch(() => { if (!settled) { settled = true; clearTimeout(t); resolve(onTimeout()); } });
  });
}

export async function canAutoplayWithAudio(): Promise<boolean> {
  // If we already have a decided value, return it synchronously
  if (__cachedAutoplayAudioAllowedValue !== undefined) return __cachedAutoplayAudioAllowedValue;
  if (__cachedAutoplayAudioAllowedPromise) return __cachedAutoplayAudioAllowedPromise;
  __cachedAutoplayAudioAllowedPromise = (async () => {
    if (typeof window === 'undefined') return false;

    // Strategy 1: AudioContext check with guard (avoid hanging resume on some browsers)
    try {
      const Ctx: any = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (typeof Ctx === 'function') {
        const ctx = new Ctx();
        try {
          if (ctx.state !== 'running' && typeof ctx.resume === 'function') {
            await withTimeout(ctx.resume(), 250, () => undefined as any);
          }
        } catch {}
        const ok = ctx && ctx.state === 'running';
        try { await withTimeout(Promise.resolve(ctx.close?.()), 150, () => undefined as any); } catch {}
        if (ok) return true;
      }
    } catch {}

    // Strategy 2: try to play a short inline audio element (guarded)
    try {
      const a = document.createElement('audio');
      a.setAttribute('playsinline', '');
      a.preload = 'auto';
      a.src = 'data:audio/mp3;base64,//uQZAAAAAAAAAAAAAAAAAAAAAAAWGluZwAAAA8AAAACAAACcQCA//////////8AAABJTE1BAAAABAAAAAEAAACQAAACcQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
      const played = await withTimeout(a.play(), 400, () => Promise.reject(new Error('timeout')) as any)
        .then(() => true)
        .catch(() => false);
      try { a.pause(); } catch {}
      if (played) return true;
    } catch {}

    return false;
  })();
  try {
    const res = await __cachedAutoplayAudioAllowedPromise;
    // Sticky semantics: once true, never downgrade to false during this document lifetime
    if (res) __cachedAutoplayAudioAllowedValue = true;
    else if (__cachedAutoplayAudioAllowedValue === undefined) __cachedAutoplayAudioAllowedValue = false;
    return __cachedAutoplayAudioAllowedValue as boolean;
  } finally {
    __cachedAutoplayAudioAllowedPromise = null;
  }
}

// Read the cached decision, if any. Returns undefined if detection has not run yet.
export function getCachedAutoplayAudioAllowed(): boolean | undefined {
  return __cachedAutoplayAudioAllowedValue;
}

export function isLikelyMobile(): boolean {
  try {
    const ua = navigator.userAgent || navigator.vendor || (window as any).opera || '';
    const uaMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);
    const coarse = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches ?? false);
    return uaMobile || coarse;
  } catch { return false; }
}
