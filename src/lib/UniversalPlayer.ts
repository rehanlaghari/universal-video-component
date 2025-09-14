import { IVideoPlayer, PlayerType } from "./interface";
import NanoStreamPlayer from "./players/NanoStreamPlayer";
import ByteplusPlayer from "./players/ByteplusPlayer";
//import StreamConfigAdapter from "./utils/StreamConfigAdapter";
import StreamConfigAdapter from "./utils/StreamConfigAdapter";
//import StreamConfigAdapter, { isFlvBlackListBrowser } from "./utils/StreamConfigAdapter";
import { AUTO_SWITCH_INTERVAL_MS, VideoEvents } from "./constants";
import createPlayer from "./core/PlayerFactory";

/**
 * Features:
 * - switch line manually
 * - auto switch to backup lines when timeout
 * - auto pause video when hidden
 * 
 */
class UniversalPlayer {
  private player: IVideoPlayer;
  private vid: string | undefined;
  private visibilityHandler: () => void;

  private lineTotal: number = 0;
  private lineIndex: number = 0;
  private autoSwitchLineInterval: number | undefined;

  constructor(
    private publicPath: string,
    private containerElement: HTMLDivElement,
    private streamConfigAdapter: StreamConfigAdapter,
    private forcePlayer: PlayerType = "none"
  ) {

    this.player = createPlayer(this.publicPath, this.containerElement, this.streamConfigAdapter, this.forcePlayer);

    this.visibilityHandler = () => {
      if (document.hidden) {
        this.player.pause();
      } else {
        this.player.play().catch((e) => {
          console.log('resume fail:', e);
        })
      }
    }

    document.removeEventListener('visibilitychange', this.visibilityHandler);
    document.addEventListener('visibilitychange', this.visibilityHandler);
  }

  // listen to events here
  public emitter() {
    return this.player;
  }

  public async setVid(vid: string) {
    this.vid = vid;
    if (this.player instanceof NanoStreamPlayer) {
      this.lineTotal = this.streamConfigAdapter.getNanoEntries(vid).length;
      this.lineIndex = this.lineIndex < this.lineTotal ? this.lineIndex : 0;
      await this.player.setSrc(this.streamConfigAdapter.getNanoConfig(vid), vid);
      await this.player.switchStream(this.lineIndex);
    } else if (this.player instanceof ByteplusPlayer) {
      const flvEntries = this.streamConfigAdapter.getFlvEntries(vid);
      this.lineTotal = flvEntries.length;
      this.lineIndex = this.lineIndex < this.lineTotal ? this.lineIndex : 0; // persist index if line number enough
      await this.player.setSrc(flvEntries[this.lineIndex]!);
    }
  }

  public getVid() {
    return this.vid;
  }

  public getLineIndex() {
    return this.lineIndex;
  }

  public getLineTotal() {
    return this.lineTotal;
  }

  public async switchLine(index: number) {
    if (index >= this.lineTotal) {
      throw new Error('line index out of range');
    }

    this.lineIndex = index;
    this.player.emit(VideoEvents.SwitchLine, index);
    if (this.player instanceof NanoStreamPlayer) {
      await this.player.switchStream(this.lineIndex);
    } else if (this.player instanceof ByteplusPlayer) {
      const flvEntries = this.streamConfigAdapter.getFlvEntries(this.vid!);
      await this.player.setSrc(flvEntries[this.lineIndex]!);
      await this.player.play();
    }
  }

  private async switchToNextLine() {
    const index = (this.lineIndex + 1) % this.lineTotal;
    await this.switchLine(index);
  }

  public play() {

    return new Promise<void>((resolve, reject) => {
      if (this.autoSwitchLineInterval) {
        clearInterval(this.autoSwitchLineInterval);
        this.autoSwitchLineInterval = undefined;
      }

      this.autoSwitchLineInterval = setInterval(() => {
        this.switchToNextLine().then(() => {
          if (this.player instanceof ByteplusPlayer) {
            clearInterval(this.autoSwitchLineInterval);
            resolve();
          }
        }).catch((err) => {
          clearInterval(this.autoSwitchLineInterval);
          reject(err);
        });
      }, AUTO_SWITCH_INTERVAL_MS);

      this.player.play().then(() => {
        clearInterval(this.autoSwitchLineInterval);
        resolve();
      }).catch((err)=>{
        reject(err);
      });

    });

  }

  public pause() {
    this.player.pause();
  }

  public destory() {
    this.player.destory();
    clearInterval(this.autoSwitchLineInterval);
    document.removeEventListener('visibilitychange', this.visibilityHandler);
  }

  /**
   * audio track related
   */

  public getMuted() {
    return this.player.getMuted();
  }

  public setMuted(value: boolean) {
    this.player.setMuted(value);
  }

  public getOriginalPlayer() {
    return this.player.getPlayer();
  }

  // New API; keep legacy destory() for backward compatibility
  public destroy() {
    this.destory();
  }

  public getVolume() {
    return this.player.getVolume();
  }

  public setVolume(value: number) {
    this.player.setVolume(value);
  }
}

export default UniversalPlayer;
