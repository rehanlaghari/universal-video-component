export type PlayerState = 'idle' | 'ready' | 'playing' | 'paused' | 'stopped' | 'destroyed';

export interface IVideoPlayerListener {
  // Called when player becomes ready to use
  onReady?(): void;

  // General state changes
  onPlay?(): void;
  onPause?(): void;
  onStop?(): void;
  onDestroy?(): void;

  // Media and stream related
  onVidChanged?(vid: string): void;
  onStreamSelected?(index: any): void;
  onResolutionChanged?(index: any): void;

  // Audio and zoom
  onMutedChanged?(flag: boolean): void;
  onVolumeChanged?(value: number): void; // 0..1
  onZoomChanged?(zoom: number): void;

  // Error reporting
  onError?(error: unknown): void;
}

export interface IVideoPlayer {
  play: () => Promise<void>;
  stop: () => Promise<void>;
  pause: () => Promise<void>;
  getState: () => PlayerState;
  setMuted: (flag: boolean) => void;
  getMuted: () => boolean | undefined;
  setVid: (vid: string) => Promise<void>;

  // changeNextLine: () => Promise<void>;
  selectStream: (index: any) => Promise<void>;
  setResolution: (index: any) => Promise<void>;

  initPlayer: (source: any) => Promise<void>;
  destroyAll: () => Promise<void>;

  setPlayerCallbackEvents: (eventFn: any) => void;
  setPlayerListeners: (listener: IVideoPlayerListener) => () => void;

  zoomIn: (adjust: number) => void;
  zoomOut: (adjust: number) => void;
  resetZoom: () => void;

  setPreviewImage: (url: string | null) => void;
  setSpinner: (visible: boolean) => void;

  // Configure and show a custom unmute overlay button. When provided, the
  // player renders its own overlay to request a user gesture for audio.
  // Passing null hides the overlay.
  setUnmuteOverlay: (options: UnmuteOverlayOptions | null) => void;

  getVolume: () => number;
  setVolume: (value: number) => void;

  getContainer: () => HTMLDivElement | null;
  getOverlayRoot: () => HTMLDivElement | null;
}

export type SpeedStats = {
  signalStrength: number,
  avgSpeed: number,
}

export type UnmuteOverlayOptions = {
  label?: string; // Main button label
  subLabel?: string; // Optional helper text under the button
  position?: 'center' | 'bottom'; // Where to place the overlay
};
