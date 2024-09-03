import EventEmitter from "@ct/eventemitter3";
import loadPlayer from "../loadPlayer";

class MpegtsPlayer extends EventEmitter {

  private player: mpegts.Player | undefined;
  private videoElement: HTMLVideoElement;

  constructor(
    private publicPath: string,
    private containerElement: HTMLDivElement
  ) {
    super();
    this.videoElement = document.createElement('video');
    this.containerElement.appendChild(this.videoElement);
  }

  private async createPlayer(url: string) {
    await loadPlayer('mpegts', this.publicPath);
    if (this.player) {
      this.player.unload();
      this.player.detachMediaElement();
      this.player.destroy();
    }

    this.player = mpegts.createPlayer({
      type: 'flv', // 'mp4',
      isLive: true,
      cors: true,
      // url: 'https://live.wzzbb.top/nlive/M69A4.flv'
      url
    }, {
      enableWorker: true,
      liveBufferLatencyChasing: true
    });
    this.player.attachMediaElement(this.videoElement);
  }

  public async setSrc(url: string) {
    await this.createPlayer(url);
  }

  public async play() {
    if (!this.player) {
      throw new Error('Player not ready yet')
    }
    this.player.load();
    try {
      await this.player.play();
    } catch (err) {
      // in case user interact with the document first
      this.player.muted = true;
      await this.player.play();
    }
  }

  public pause() {
    if (this.player) {
      this.player.pause();
    }
  }

  public stop() {
    if (this.player) {
      this.player.unload();
    }
  }

  public destory() {
    if (this.player) {
      this.player.unload();
      this.player.detachMediaElement();
      this.player.destroy();
    }
    this.videoElement.remove();
  }
}

export default MpegtsPlayer;