// Minimal VePlayer types used by our integration
export interface VePlayerOptions {
  id?: string | HTMLElement;
  el?: HTMLElement;
  url?: string;
  controls?: boolean;
  autoplay?: boolean | { muted?: boolean };
  muted?: boolean;
  isLive?: boolean;
  streamType?: 'flv' | 'hls' | 'mp4' | string;
  type?: 'flv' | 'hls' | 'mp4' | string;
  useSoftDecoding?: boolean;
  decodeType?: 'software' | 'hardware' | string;
  degradation?: any;
  codec?: string;
  marginControls?: boolean;
  videoAttributes?: Record<string, any>;
  videoFillMode?: string;
  preloadTime?: number;
  useMMS?: boolean;
  isMobile?: boolean;
  flv?: Record<string, any>;
  flvOptions?: Record<string, any>;
  closeVideoClick?: boolean;
  closeVideoDblclick?: boolean;
  fullscreen?: { disable?: boolean };
  vodLogOpts?: {
    vtype?: string;
    tag?: string;
    line_app_id: number;
    line_user_id?: string | number;
  };
}

export interface VePlayerInstance {
  on(event: string, handler: (...args: any[]) => void): void;
  off?(event: string, handler: (...args: any[]) => void): void;
  play(): Promise<void> | void;
  pause(): Promise<void> | void;
  destroy(): Promise<void> | void;
  muted: boolean;
  volume: number;
  state?: number;
  paused?: boolean;
}

declare global {
  interface Window {
    VePlayer: new (options: VePlayerOptions) => VePlayerInstance & object;
  }
}

export {};
