export type PlayerState = 'idle' | 'ready' | 'playing' | 'paused' | 'stopped' | 'destroyed';

// Public event types for status/telemetry
export type PlayerStatus =
  | 'idle'
  | 'initializing'
  | 'ready'
  | 'playing'
  | 'paused'
  | 'stopped'
  | 'destroyed'
  | `error:${string}`;

export type TelemetryEvent =
  | { kind: 'telemetry'; type: 'perf:first-frame'; data: any }
  | { kind: 'telemetry'; type: 'qoe:bucket'; data: any }
  | { kind: 'telemetry'; type: 'byteplus:fps'; data: { fps: number; windowMs: number; soft: boolean; method?: 'quality' | 'rvfc' } }
  | { kind: 'telemetry'; type: 'byteplus:soft-decoding'; data: { enabled: boolean } };

export type StatusEvent = { kind: 'status'; status: PlayerStatus; detail?: any };
export type ErrorEvent = { kind: 'error'; code: string; message: string; cause?: unknown };
export type PlayerEvent = TelemetryEvent | StatusEvent | ErrorEvent;

export interface IVideoPlayerListener {
  // Called when player becomes ready to use
  onReady?(): void;

  // General state changes
  onPlay?(): void;
  onPause?(): void;
  onStop?(): void;
  onDestroy?(): void;

  // Media and stream related
  onStreamSelected?(index: any): void;
  onResolutionChanged?(index: any): void;

  // Audio and zoom
  onMutedChanged?(flag: boolean): void;
  onVolumeChanged?(value: number): void; // 0..1
  onZoomChanged?(zoom: number): void;

  // Error reporting
  onError?(error: unknown): void;
}

import type { StreamEntry } from './config/StreamConfig';

export interface IVideoPlayer {
  play: () => Promise<void>;
  stop: () => Promise<void>;
  pause: () => Promise<void>;
  getState: () => PlayerState;
  setMuted: (flag: boolean) => void;
  getMuted: () => boolean | undefined;

  // changeNextLine: () => Promise<void>;
  selectStream: (index: any) => Promise<void>;
  setResolution: (index: any) => Promise<void>;

  initPlayer: (source: StreamEntry) => Promise<void>;
  destroyAll: () => Promise<void>;

  subscribe: (handler: (event: PlayerEvent) => void) => () => void;

  zoomIn: (adjust: number) => void;
  zoomOut: (adjust: number) => void;
  resetZoom: () => void;

  setPreviewImage: (url: string | null) => void;
  // Provide an external spinner element; player manages its visibility
  setSpinner: (spinner: HTMLDivElement | null) => void;
  // Access the spinner element the player manages
  getSpinner: () => HTMLDivElement | null;
  // Explicitly control spinner visibility
  showSpinner: () => void;
  hideSpinner: () => void;

  // Configure and show a custom unmute overlay button. When provided, the
  // player renders its own overlay to request a user gesture for audio.
  // Passing null hides the overlay.
  setUnmuteOverlay: (options: UnmuteOverlayOptions | null) => void;
  // Read current unmute overlay configuration
  getUnmuteOverlay: () => UnmuteOverlayOptions | null;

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
  // Provide a fully custom element to render inside the overlay container.
  // When provided, the default button/sublabel are not shown.
  // The container still manages visibility and positioning.
  element?: HTMLElement;
  // If true (default) the overlay container will handle click-to-unmute by
  // calling setMuted(false) and attempting play(). Set to false if your
  // custom element handles gesture logic itself.
  clickToUnmute?: boolean;
};

// Optional facade-level configuration for UniversalStreamPlayer
export type UniversalPlayerOptions = {
  // Provide an overlay config or set to false to disable overlay setup by the facade
  unmuteOverlay?: UnmuteOverlayOptions | false;
  // Start muted initially so overlay is visible until a user gesture
  startMuted?: boolean;
};
