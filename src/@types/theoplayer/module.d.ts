declare module 'theoplayer' {
  export interface ChromelessPlayer {
    play: () => Promise<void> | void;
    pause: () => Promise<void> | void;
    destroy?: () => void;
    muted?: boolean;
    volume?: number;
    source?: any;
  }
}

