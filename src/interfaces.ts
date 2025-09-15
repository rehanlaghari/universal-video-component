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
  setMuted: (flag: boolean) => void;
  getMuted: () => boolean | undefined;
  setVid: (vid: string) => Promise<void>;

  // changeNextLine: () => Promise<void>;
  selectStream: (index: any) => Promise<void>;

  setResolution: (index: any) => Promise<void>;

  // setAutoChangeLine: (flag: boolean) => void;
  // setAutoReconnect: (flag: boolean) => void;
  // setAutoChangeResolution: (flag: boolean) => void;

  initPlayer: (action: string, sourceConfig: string) => Promise<void>;

  destroyAll: () => Promise<void>;

  // getCoreStoreState: () => Partial<AppState> | undefined;
  // startClipVideoRecord: () => void;
  // stopClipVideoRecord: () => void;
  // playClip: () => void;
  // setFfmpeg: (ffmpega: FFmpeg) => void;
  // setUserInfo: (userInfo: any) => void;

  setPlayerCallbackEvents: (eventFn: any) => void;
  setPlayerListeners: (listener: IVideoPlayerListener) => () => void;

  zoomIn: (adjust: number) => void;
  zoomOut: (adjust: number) => void;
  resetZoom: () => void;

  setPreviewImage: (url: string | null) => void;
  setSpinner: (visible: boolean) => void;

  getVolume: () => number;
  setVolume: (value: number) => void;

  // setWidthHeight: (value: any) => void;
  // getVideoRef: () => HTMLDivElement | null;

  getContainer: () => HTMLDivElement | null;
  getOverlayRoot: () => HTMLDivElement | null;
}

export type SpeedStats = {
  signalStrength: number,
  avgSpeed: number,
}
