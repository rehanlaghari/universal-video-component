// Lightweight, permissive THEOplayer typings to avoid blocking on full SDK types.
// If you install the official THEOplayer SDK with bundled types, you can remove
// this file and rely on the upstream declarations.
declare module 'theoplayer' {
  export type THEOPlayerTextTrackKind = 'subtitles' | 'captions' | 'descriptions' | 'chapters' | 'metadata' | string;
  export type THEOPlayerSourceType = 'application/x-mpegURL' | 'application/dash+xml' | string;
  export type THEOPlayerSourceItem = { src: string; type?: THEOPlayerSourceType; drm?: any; [key: string]: any };
  export type THEOPlayerSource = { sources: THEOPlayerSourceItem[]; [key: string]: any } | any;

  export interface THEOEventMap {
    playing: Event;
    pause: Event;
    paused: Event;
    play: Event;
    ended: Event;
    timeupdate: Event;
    loadeddata: Event;
    canplay: Event;
    canplaythrough: Event;
    seeking: Event;
    seeked: Event;
    waiting: Event;
    error: Event & { error?: any };
    [type: string]: Event;
  }

  export interface ChromelessPlayer {
    // Core controls
    play(): Promise<void> | void;
    pause(): Promise<void> | void;
    destroy?(): void;

    // Media state
    muted: boolean;
    volume: number;
    currentTime?: number;
    duration?: number;
    paused?: boolean;
    playbackRate?: number;
    videoWidth?: number;
    videoHeight?: number;

    // Source
    source: THEOPlayerSource | null;
    setSource?(src: THEOPlayerSource): void;

    // Events
    addEventListener?<K extends keyof THEOEventMap>(type: K, listener: (ev: THEOEventMap[K]) => void): void;
    removeEventListener?<K extends keyof THEOEventMap>(type: K, listener: (ev: THEOEventMap[K]) => void): void;
    on?(type: string, listener: (...args: any[]) => void): void;
    off?(type: string, listener: (...args: any[]) => void): void;

    // Underlying element (not guaranteed by all builds)
    videoElement?: HTMLVideoElement;

    // Optional seek API
    seek?(time: number): void;

    // Index signature to allow accessing additional SDK members without type errors
    [key: string]: any;
  }
}

