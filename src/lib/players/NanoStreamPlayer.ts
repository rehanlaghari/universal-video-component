import EventEmitter from "@ct/eventemitter3";
import loadPlayer from "../loadPlayer";
import './NanoDisableOverlay.css';

let globalNanoIndex = 0;

class NanoStreamPlayer extends EventEmitter {

  private player: NanoPlayer | undefined;
  private subContainer: HTMLDivElement;

  private src: nano.Config | null = null;
  private vid: string | null = null;

  constructor(
    private publicPath: string,
    private containerElement: HTMLDivElement
  ) {
    super();
    this.subContainer = document.createElement('div');
    globalNanoIndex++;
    this.subContainer.id = `nano-player-${globalNanoIndex}`;
    this.containerElement.appendChild(this.subContainer);
  }

  private async createPlayer() {
    await loadPlayer('NanoPlayer', this.publicPath);
    if (this.player) {
      this.player.destroy();
    }

    this.player = new NanoPlayer(this.subContainer.id);

    await this.player.setup(this.src!);
  }

  public async setSrc(src: nano.Config, vid: string) {
    this.vid = vid;
    if (!this.src) {
      this.src = src;
      await this.createPlayer();
    } else {
      await this.player?.updateSource({ entries: src.source?.entries });
    }
  }

  public getSrc() {
    return this.src;
  }

  public getVid() {
    return this.vid;
  }

  public async play() {
    if (!this.player) {
      throw new Error('Player not ready yet or destoried')
    }
    try {
      await this.player.play();
    } catch (err) {
      console.log(err);
      // in case user interact with the document first
      this.player.mute();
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
      // this.player.;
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

export default NanoStreamPlayer;

