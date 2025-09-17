declare global {
  interface Window {
    __UVC_ASSETS__?: Partial<Record<'theo' | 'byteplus' | 'nano', { script?: string; css?: string }>>;
    UVC_ASSETS?: Partial<Record<'theo' | 'byteplus' | 'nano', { script?: string; css?: string }>>;
  }
}

export type VendorKey = 'theo' | 'byteplus' | 'nano';
export type AssetAlias = { script?: string; css?: string };
export type AssetAliasMap = Partial<Record<VendorKey, AssetAlias>>;

const DEFAULTS: Record<VendorKey, { script: string; css?: string }> = {
  // Obscured, non-branded default paths — you can remap via window.__UVC_ASSETS__ or your own config
  theo: { script: '/assets/p/tp.js' },
  byteplus: { script: '/assets/p/vp.js', css: '/assets/p/vp.css' },
  nano: { script: '/assets/p/np.js' },
};

export function getVendorAssets(key: VendorKey): { script: string; css?: string } {
  // Support both __UVC_ASSETS__ and UVC_ASSETS; ensure a global object exists so code can safely write to it later
  let g: AssetAliasMap | undefined;
  if (typeof window !== 'undefined') {
    const haveA = !!(window as any).__UVC_ASSETS__;
    const haveB = !!(window as any).UVC_ASSETS;
    if (!haveA && !haveB) {
      (window as any).__UVC_ASSETS__ = {};
      (window as any).UVC_ASSETS = (window as any).__UVC_ASSETS__;
    } else if (haveA && !haveB) {
      (window as any).UVC_ASSETS = (window as any).__UVC_ASSETS__;
    } else if (!haveA && haveB) {
      (window as any).__UVC_ASSETS__ = (window as any).UVC_ASSETS;
    }
    g = (window as any).__UVC_ASSETS__ || (window as any).UVC_ASSETS;
  }
  const override = (g?.[key]) || {} as AssetAlias;
  const base = DEFAULTS[key];
  return {
    script: override.script || base.script,
    css: override.css || base.css,
  };
}

export function setGlobalAssets(map: AssetAliasMap): void {
  if (typeof window === 'undefined') return;
  const next = { ...(window.__UVC_ASSETS__ || window.UVC_ASSETS || {}), ...(map || {}) } as AssetAliasMap;
  window.__UVC_ASSETS__ = next;
  window.UVC_ASSETS = next;
}
