import EventEmitter from "@ct/eventemitter3";
import loadPlayer from "../loadPlayer";

let globalNanoIndex = 0;

class NanoStreamPlayer extends EventEmitter {

  private player: NanoPlayer | undefined;
  private subContainer: HTMLDivElement;

  private src: string = '';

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
    await loadPlayer('JessibucaPro', this.publicPath);
    if (this.player) {
      this.player.destroy();
    }

    this.player = new NanoPlayer(this.subContainer.id);

    // this.player = new JessibucaPro({
    //   decoder: `${this.publicPath}js/decoder-pro.js`,
    //   container: this.subContainer,
    //   isFlv: true,
    //   hiddenAutoPause: true,
    //   useSIMD: false,
    //   isNotMute: true
    // });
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