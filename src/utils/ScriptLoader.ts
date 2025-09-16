const scriptCache = new Map<string, Promise<void>>();
const cssCache = new Map<string, Promise<void>>();

export function ensureScript(src: string): Promise<void> {
  if (!src) return Promise.resolve();
  const key = src;
  const existing = scriptCache.get(key);
  if (existing) return existing;
  const p = new Promise<void>((resolve, reject) => {
    // If a matching script tag already exists and is loaded, resolve immediately
    const present = Array.from(document.scripts).find((s) => s.src && s.src.includes(src));
    if (present && (present as any).dataset?.loaded === '1') {
      resolve();
      return;
    }
    const s = present || document.createElement('script');
    s.async = true;
    s.src = src;
    const done = () => {
      try { (s as any).dataset = (s as any).dataset || {}; (s as any).dataset.loaded = '1'; } catch {}
      resolve();
    };
    s.onload = done;
    s.onerror = () => reject(new Error(`Failed to load script: ${src}`));
    if (!present) document.head.appendChild(s);
  });
  scriptCache.set(key, p);
  return p;
}

export function ensureCss(href: string): Promise<void> {
  if (!href) return Promise.resolve();
  const key = href;
  const existing = cssCache.get(key);
  if (existing) return existing;
  const p = new Promise<void>((resolve) => {
    const present = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).find((l) => (l as HTMLLinkElement).href?.includes(href));
    if (present) { resolve(); return; }
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.onload = () => resolve();
    // Don't reject on CSS load errors; many browsers don't fire onerror consistently
    link.onerror = () => resolve();
    document.head.appendChild(link);
  });
  cssCache.set(key, p);
  return p;
}

