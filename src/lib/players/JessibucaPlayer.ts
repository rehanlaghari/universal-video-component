import EventEmitter from "@ct/eventemitter3";
import loadPlayer from "../loadPlayer";
import { VideoEvents } from "../constants";
import { IVideoPlayer } from "../interface";

class JessibucaPlayer extends EventEmitter implements IVideoPlayer {

  private player: JessibucaPro | undefined;
  private subContainer: HTMLDivElement | null;

  private src: string = '';

  private isPaused: boolean = false;

  private presetMuted: boolean = false; // allow preset muted value before player init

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

    if (!this.subContainer) { // may be destoried during loading player package
      throw new Error('Player already be destoried');
    }

    if (this.player) {
      this.destory();
      this.subContainer = document.createElement('div');
      this.containerElement.appendChild(this.subContainer);
    }

    this.player = new JessibucaPro({
      decoder: `${this.publicPath}js/decoder-pro.js`,
      container: this.subContainer!,
      isFlv: true,
      hiddenAutoPause: false, // implement this feature together with other players in UniversalPlayer
      useSIMD: false,
      isNotMute: !this.presetMuted
    });

    this.player.on(JessibucaPro.EVENTS.load, () => {
      if (this.isPaused) {
        // show loading when start resume
        this.emit(VideoEvents.Loading);
        this.isPaused = false;
      }
    });

    this.player.on(JessibucaPro.EVENTS.play, () => {
      this.emit(VideoEvents.Play);
    });

    this.player.on(JessibucaPro.EVENTS.pause, () => {
      this.isPaused = true;
      this.emit(VideoEvents.Pause);
    });

    this.player.on(JessibucaPro.EVENTS.error, (err) => {
      this.emit(VideoEvents.Error, err);
    });
  }

  public async setSrc(url: string) {
    this.src = url;
    this.emit(VideoEvents.Loading);
    await this.createPlayer();
  }

  public getSrc() {
    return this.src;
  }

  public async play() {
    if (!this.player) {
      throw new Error('Player not ready yet or destoried')
    }

    try {
      await this.player.play(this.src);

    } catch (err) {
      console.log(err);
      // in case user interact with the document first
      // this.player.mute();
      this.setMuted(true);
      await this.player.play(this.src);
    }
  }

  public pause() {
    if (this.player) {
      this.player.pause(false);
    }
  }

  public destory() {
    if (this.player) {
      this.player.destroy();
      this.player = undefined;
    }
    this.subContainer!.remove();
    this.subContainer = null;
  }

  /**
   * audio track related
   */

  public getMuted() {
    if (this.player) {
      return this.player.isMute();
    } else {
      return this.presetMuted;
    }
  }

  public setMuted(value: boolean) {
    if (this.player) {
      if (value) {
        this.player.mute();
        this.emit(VideoEvents.MutedChange, value);
      } else {
        this.player.cancelMute();
      }
    } else {
      this.presetMuted = value;
    }
  }

}

export default JessibucaPlayer;