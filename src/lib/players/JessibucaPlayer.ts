import EventEmitter from "@ct/eventemitter3";
import loadPlayer from "../loadPlayer";

class JessibucaPlayer extends EventEmitter {

  private player: JessibucaPro | undefined;
  private subContainer: HTMLDivElement;
  // private videoElement: HTMLVideoElement;
  // private playerLoaded: boolean = false;

  private src: string = '';

  constructor(
    private publicPath: string,
    private containerElement: HTMLDivElement
  ) {
    super();
    this.subContainer = document.createElement('div');
    // this.videoElement = document.createElement('video');
    this.containerElement.appendChild(this.subContainer);
  }

  private async createPlayer() {
    await loadPlayer('JessibucaPro', this.publicPath);
    if (this.player) {
      this.player.destroy();
    }

    this.player = new JessibucaPro({
      decoder: `${this.publicPath}js/decoder-pro.js`,
      container: this.subContainer,
      // isFullResize: true,
      isFlv: true,
      hiddenAutoPause: true,
      useSIMD: false
    })

    // this.player = mpegts.createPlayer({
    //   type: 'flv', // 'mp4',
    //   isLive: true,
    //   cors: true,
    //   url: this.src
    // }, {
    //   enableWorker: true,
    //   liveBufferLatencyChasing: true
    // });
    // this.player.attachMediaElement(this.videoElement);
    // this.player.load();
    // this.playerLoaded = true;
  }

  public async setSrc(url: string) {
    this.src = url;
    await this.createPlayer();
  }

  public getSrc() {
    return this.src;
  }

  public async play() {
    if (!this.player) {
      throw new Error('Player not ready yet or destoried')
    }
    // if (!this.playerLoaded) {
    //   this.player.load();
    //   this.playerLoaded = true;
    // }
    try {
      await this.player.play(this.src);
    } catch (err) {
      // in case user interact with the document first
      // this.player.muted = true;
      this.player.mute();
      await this.player.play();
    }
  }

  public pause() {
    if (this.player) {
      this.player.pause(false);
    }
  }

  public stop() {
    if (this.player) {
      // this.player.unload();
      this.player.close()
      // this.playerLoaded = false;
    }
  }

  public destory() {
    if (this.player) {
      this.player.destroy();
      this.player = undefined;
    }
    // this.videoElement.remove();
    this.subContainer.remove();
  }
}

export default JessibucaPlayer;