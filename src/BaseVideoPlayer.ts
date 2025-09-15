import { IVideoPlayer, IVideoPlayerListener } from './interfaces';

type PlayerState = 'idle' | 'ready' | 'playing' | 'paused' | 'stopped' | 'destroyed';

export class BaseVideoPlayer implements IVideoPlayer {
  private container: HTMLDivElement | null = null;
  private state: PlayerState = 'idle';
  private muted: boolean | undefined = undefined;
  private volume: number = 1;
  private vid: string = '';
  private selectedStream: any = undefined;
  private selectedResolution: any = undefined;
  private zoom: number = 1;
  private listeners = new Set<IVideoPlayerListener>();
  private eventFn: any = null;

  constructor(container?: HTMLDivElement | null) {
    this.container = container ?? null;
  }

  // Lifecycle
  async initPlayer(action: string, sourceConfig: string): Promise<void> {
    // Placeholder init; in a real implementation, parse configs and set up media
    this.state = 'ready';
    this.notify(l => l.onReady?.());
    this.callEventFn('ready', { action, sourceConfig });
  }

  async destroyAll(): Promise<void> {
    this.state = 'destroyed';
    this.notify(l => l.onDestroy?.());
    this.callEventFn('destroy', undefined);
    this.listeners.clear();
    this.container = null;
  }

  // Playback
  async play(): Promise<void> {
    this.state = 'playing';
    this.notify(l => l.onPlay?.());
    this.callEventFn('play', undefined);
  }

  async pause(): Promise<void> {
    this.state = 'paused';
    this.notify(l => l.onPause?.());
    this.callEventFn('pause', undefined);
  }

  async stop(): Promise<void> {
    this.state = 'stopped';
    this.notify(l => l.onStop?.());
    this.callEventFn('stop', undefined);
  }

  // Streams / Resolution
  async selectStream(index: any): Promise<void> {
    this.selectedStream = index;
    this.notify(l => l.onStreamSelected?.(index));
    this.callEventFn('streamSelected', index);
  }

  async setResolution(index: any): Promise<void> {
    this.selectedResolution = index;
    this.notify(l => l.onResolutionChanged?.(index));
    this.callEventFn('resolutionChanged', index);
  }

  // Identity
  async setVid(vid: string): Promise<void> {
    this.vid = vid;
    this.notify(l => l.onVidChanged?.(vid));
    this.callEventFn('vidChanged', vid);
  }

  // Audio
  setMuted(flag: boolean): void {
    this.muted = flag;
    this.notify(l => l.onMutedChanged?.(flag));
    this.callEventFn('mutedChanged', flag);
  }

  getMuted(): boolean | undefined {
    return this.muted;
  }

  getVolume(): number {
    return this.volume;
  }

  setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value));
    this.notify(l => l.onVolumeChanged?.(this.volume));
    this.callEventFn('volumeChanged', this.volume);
  }

  // Zoom
  zoomIn(adjust: number): void {
    this.setZoom(this.zoom + Math.abs(adjust));
  }

  zoomOut(adjust: number): void {
    this.setZoom(Math.max(1, this.zoom - Math.abs(adjust)));
  }

  resetZoom(): void {
    this.setZoom(1);
  }

  // Listeners
  setPlayerCallbackEvents(eventFn: any): void {
    this.eventFn = eventFn;
  }

  setPlayerListeners(listener: IVideoPlayerListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  // Container
  getContainer(): HTMLDivElement | null {
    return this.container;
  }

  // Internals
  private setZoom(value: number) {
    this.zoom = value;
    this.notify(l => l.onZoomChanged?.(this.zoom));
    this.callEventFn('zoomChanged', this.zoom);
  }

  private notify(fn: (l: IVideoPlayerListener) => void) {
    for (const l of this.listeners) {
      try {
        fn(l);
      } catch (e) {
        // Listener errors should not crash the player
        this.callEventFn('listenerError', e);
      }
    }
  }

  private callEventFn(type: string, payload: unknown) {
    try {
      this.eventFn?.(type, payload);
    } catch {
      // ignore
    }
  }
}

