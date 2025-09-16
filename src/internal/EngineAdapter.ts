import type { UnmuteOverlayOptions, PlayerEvent } from '../interfaces';

// Internal adapter interface implemented by engine-specific players.
export interface EngineAdapter {
  initPlayer: (source: any) => Promise<void>;
  destroyAll: () => Promise<void>;

  play: () => Promise<void>;
  pause: () => Promise<void>;
  stop: () => Promise<void>;

  // Stream selection helpers (no-op for most engines, but surfaced via facade)
  selectStream: (index: any) => Promise<void>;
  setResolution: (index: any) => Promise<void>;

  setMuted: (flag: boolean) => void;
  getMuted: () => boolean | undefined;
  getVolume: () => number;
  setVolume: (value: number) => void;

  // Overlay hooks delegated by the facade
  setPreviewImage: (url: string | null) => void;
  setSpinner: (spinner: HTMLDivElement | null) => void;
  getSpinner: () => HTMLDivElement | null;
  showSpinner: () => void;
  hideSpinner: () => void;
  setUnmuteOverlay: (options: UnmuteOverlayOptions | null) => void;

  // Container
  getContainer: () => HTMLDivElement | null;
  getOverlayRoot: () => HTMLDivElement | null;

  // Event piping from adapters up to the facade
  subscribe: (fn: (event: PlayerEvent) => void) => () => void;

  // Zoom proxies (optional per engine, but exposed by facade)
  zoomIn: (adjust: number) => void;
  zoomOut: (adjust: number) => void;
  resetZoom: () => void;
}
