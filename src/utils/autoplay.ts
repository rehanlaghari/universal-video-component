export async function canAutoplayWithAudio(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  // Prefer AudioContext-based detection — fast and does not require media fetch.
  try {
    const Ctx: any = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (typeof Ctx === 'function') {
      const ctx = new Ctx();
      try { if (typeof ctx.resume === 'function') await ctx.resume(); } catch {}
      const ok = ctx && ctx.state === 'running';
      try { await ctx.close?.(); } catch {}
      if (ok) return true;
    }
  } catch {}
  // Fallback: attempt to play a short silent inline audio; some engines allow it if audio autoplay is enabled.
  try {
    const a = document.createElement('audio');
    a.setAttribute('playsinline', '');
    a.preload = 'auto';
    a.src =
      'data:audio/mp3;base64,//uQZAAAAAAAAAAAAAAAAAAAAAAAWGluZwAAAA8AAAACAAACcQCA//////////8AAABJTE1BAAAABAAAAAEAAACQAAACcQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
    // Unmuted play; browsers that block audio autoplay will reject.
    await a.play();
    try { a.pause(); } catch {}
    return true;
  } catch {}
  return false;
}

export function isLikelyMobile(): boolean {
  try {
    const ua = navigator.userAgent || navigator.vendor || (window as any).opera || '';
    const uaMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);
    const coarse = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches ?? false);
    return uaMobile || coarse;
  } catch { return false; }
}

