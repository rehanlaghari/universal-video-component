import EventEmitter from "@ct/eventemitter3";
import loadPlayer from "../loadPlayer";
import { VideoEventType } from "../constants";

class JessibucaPlayer extends EventEmitter {

  private player: JessibucaPro | undefined;
  private subContainer: HTMLDivElement;

  private src: string = '';

  private isPaused: boolean = false;

  constructor(
    private publicPath: string,
    private containerElement: HTMLDivElement
  ) {
    super();
    this.subContainer = document.createElement('div');
    this.containerElement.appendChild(this.subContainer);
  }

  private async createPlayer() {
    await loadPlayer('JessibucaPro', this.publicPath);
    if (this.player) {
      this.destory();
      this.subContainer = document.createElement('div');
      this.containerElement.appendChild(this.subContainer);
    }

    this.player = new JessibucaPro({
      decoder: `${this.publicPath}js/decoder-pro.js`,
      container: this.subContainer,
      isFlv: true,
      hiddenAutoPause: true,
      useSIMD: false,
      isNotMute: true
    });

    this.player.on(JessibucaPro.EVENTS.error, (err) => {
      this.emit(VideoEventType.Error, err);
    })
  }

  public async setSrc(url: string) {
    this.src = url;
    this.emit(VideoEventType.Loading);
    await this.createPlayer();
  }

  public getSrc() {
    return this.src;
  }

  public async play() {
    if (!this.player) {
      throw new Error('Player not ready yet or destoried')
    }
    if (this.isPaused) {
      // show loading when start resume
      this.emit(VideoEventType.Loading);
      this.isPaused = false;
    }
    try {
      await this.player.play(this.src);
      this.emit(VideoEventType.Play);
    } catch (err) {
      console.log(err);
      // in case user interact with the document first
      this.player.mute();
      await this.player.play(this.src);
      this.emit(VideoEventType.Play);
    }
  }

  public pause() {
    if (this.player) {
      this.player.pause(false);
      this.isPaused = true;
      this.emit(VideoEventType.PAUSE);
    }
  }

  public destory() {
    if (this.player) {
      this.player.destroy();
      this.player = undefined;
    }
    this.subContainer.remove();
  }
}

export default JessibucaPlayer;