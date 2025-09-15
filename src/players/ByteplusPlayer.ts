import { BaseVideoPlayer } from '../BaseVideoPlayer';
import type { IVideoPlayer } from '../interfaces';

function parseSourceConfig(sourceConfig: string): string | undefined {
  // Accept either a direct URL string, or JSON with { src: string }
  try {
    const maybe = JSON.parse(sourceConfig);
    if (maybe && typeof maybe.src === 'string') return maybe.src;
  } catch {
    // not JSON; treat as URL string
  }
  return sourceConfig || undefined;
}

export class ByteplusPlayer extends BaseVideoPlayer implements IVideoPlayer {
  private video: HTMLVideoElement | null = null;

  constructor(container?: HTMLDivElement | null) {
    super(container);
  }

  async initPlayer(action: string, sourceConfig: string): Promise<void> {
    if (!this.video) {
      this.video = document.createElement('video');
      this.video.playsInline = true;
      this.video.controls = false;
      this.video.muted = true;
      const container = this.getContainer();
      if (container) {
        container.innerHTML = '';
        container.appendChild(this.video);
      }
      this.video.addEventListener('play', () => this.play());
      this.video.addEventListener('pause', () => this.pause());
      this.video.addEventListener('ended', () => this.stop());
      this.video.addEventListener('volumechange', () => {
        super.setMuted(!!this.video?.muted);
        if (this.video) super.setVolume(this.video.volume);
      });
    }

    const src = parseSourceConfig(sourceConfig);
    if (this.video && src) {
      this.video.src = src;
    }

    await super.initPlayer(action, sourceConfig);
  }

  async play(): Promise<void> {
    if (this.video) {
      await this.video.play().catch(() => {});
    }
    await super.play();
  }

  async pause(): Promise<void> {
    if (this.video && !this.video.paused) this.video.pause();
    await super.pause();
  }

  async stop(): Promise<void> {
    if (this.video) {
      try { this.video.pause(); } catch {}
      try { this.video.currentTime = 0; } catch {}
    }
    await super.stop();
  }

  setMuted(flag: boolean): void {
    if (this.video) this.video.muted = flag;
    super.setMuted(flag);
  }

  getMuted(): boolean | undefined {
    if (this.video) return this.video.muted;
    return super.getMuted();
  }

  getVolume(): number {
    if (this.video) return this.video.volume;
    return super.getVolume();
  }

  setVolume(value: number): void {
    if (this.video) this.video.volume = Math.max(0, Math.min(1, value));
    super.setVolume(value);
  }

  async setVid(vid: string): Promise<void> {
    if (this.video) this.video.src = vid;
    await super.setVid(vid);
  }

  async selectStream(index: any): Promise<void> {
    await super.selectStream(index);
  }

  async setResolution(index: any): Promise<void> {
    await super.setResolution(index);
  }

  async destroyAll(): Promise<void> {
    const container = this.getContainer();
    if (this.video) {
      try { this.video.src = ''; } catch {}
      if (container && container.contains(this.video)) {
        container.removeChild(this.video);
      }
      this.video = null;
    }
    await super.destroyAll();
  }
}

