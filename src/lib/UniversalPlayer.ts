import { IVideoPlayer, PlayerType } from "./interface";
import JessibucaPlayer from "./players/JessibucaPlayer";
import MpegtsPlayer from "./players/MpegtsPlayer";
import NanoStreamPlayer from "./players/NanoStreamPlayer";
import JSMpegPlayer from "./players/JSMpegPlayer";
import ByteplusPlayer from "./players/ByteplusPlayer";
//import StreamConfigAdapter from "./utils/StreamConfigAdapter";
import StreamConfigAdapter, { detectBrowser, isMobile } from "./utils/StreamConfigAdapter";
//import StreamConfigAdapter, { isFlvBlackListBrowser } from "./utils/StreamConfigAdapter";
import { VideoEvents } from "./constants";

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
  private isCanvas: boolean = false;

  constructor(
    private publicPath: string,
    private containerElement: HTMLDivElement,
    private streamConfigAdapter: StreamConfigAdapter,
    private forcePlayer: PlayerType = "none"
  ) {

    // Compare the browser version e.g. 
    //-1: v1 < v2
    //0: v1 == v2
    //1: v1 > v2
    let browserInfo = detectBrowser();
    /*if (
    //if ((browserInfo?.name?.toUpperCase() == 'UC BROWSER' && compareVersions(browserInfo.version, '15.5') == -1) 
      (browserInfo?.name?.toUpperCase() == 'QQ BROWSER' && compareVersions(browserInfo.version, '14.9') == -1)
      || (browserInfo?.name?.toUpperCase().includes('BAIDU') && compareVersions(browserInfo.version, '13.52') == -1)) {
      this.forcePlayer = "jsmpeg"  || browserInfo?.name?.toUpperCase() == 'CHROME'
    }*/
    if (isMobile() && (/iPad|iPhone|iPod/.test(navigator.userAgent))) {
      this.forcePlayer = "jessibuca";
    } else if (isMobile() && !(/iPad|iPhone|iPod/.test(navigator.userAgent)) && (browserInfo?.name?.toUpperCase() == 'UC BROWSER' || browserInfo?.name?.toUpperCase() == 'QQ BROWSER' || browserInfo?.name?.toUpperCase() == 'MUI BROWSER'|| browserInfo?.name?.toUpperCase() == 'MUI PHONE')) {
      this.forcePlayer = "byteplus";
      if (browserInfo?.name?.toUpperCase() == 'UC BROWSER') {
        this.isCanvas = true;
      }
    } else if (isMobile() && !(/iPad|iPhone|iPod/.test(navigator.userAgent)) && (browserInfo?.name?.toUpperCase() == 'CHROME')) {
      this.forcePlayer = "mpegts";
    }
    console.log('this.forcePlayer', this.forcePlayer);
    /*else if (browserInfo?.name?.toUpperCase() == 'UC BROWSER') {
      this.forcePlayer = "jessibuca"
    }*/
    switch (this.forcePlayer) {
      case "nano":
        this.player = new NanoStreamPlayer(this.publicPath, this.containerElement);
        break;
      case "mpegts":
        this.player = new MpegtsPlayer(this.publicPath, this.containerElement);
        break;
      case "jsmpeg":
        this.player = new JSMpegPlayer(this.publicPath, this.containerElement);
        break;
      case "jessibuca":
        this.player = new JessibucaPlayer(this.publicPath, this.containerElement);
        break;
      case "byteplus":
        this.player = new ByteplusPlayer(this.publicPath, this.containerElement, this.isCanvas);
        break;
      default:
        if (this.streamConfigAdapter.getUseNano()) {
          this.player = new NanoStreamPlayer(this.publicPath, this.containerElement);
        } else {
          if (/iPad|iPhone|iPod/.test(navigator.userAgent)) {
            // iOS
            this.player = new JessibucaPlayer(this.publicPath, this.containerElement);
          } else {
            // Android & PC
            //this.player = new MpegtsPlayer(this.publicPath, this.containerElement);
            this.player = new JessibucaPlayer(this.publicPath, this.containerElement);
          }
        }
    }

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
    } else if (this.player instanceof JessibucaPlayer || this.player instanceof MpegtsPlayer || this.player instanceof JSMpegPlayer || this.player instanceof ByteplusPlayer) {
      const flvEntries = this.player instanceof JSMpegPlayer? this.streamConfigAdapter.getTsEntries(vid) : this.streamConfigAdapter.getFlvEntries(vid);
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
    } else if (this.player instanceof JessibucaPlayer || this.player instanceof MpegtsPlayer || this.player instanceof JSMpegPlayer) {
      const flvEntries = this.player instanceof JSMpegPlayer? this.streamConfigAdapter.getTsEntries(this.vid!) : this.streamConfigAdapter.getFlvEntries(this.vid!);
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
          if (this.player instanceof JessibucaPlayer || this.player instanceof MpegtsPlayer || this.player instanceof JSMpegPlayer) {
            clearInterval(this.autoSwitchLineInterval);
            resolve();
          }
        }).catch((err) => {
          clearInterval(this.autoSwitchLineInterval);
          reject(err);
        });
      }, 5000);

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
    this.player.getPlayer();;
  }

  public getVolume() {
    return this.player.getVolume();
  }

  public setVolume(value: number) {
    this.player.setVolume(value);
  }
}

export default UniversalPlayer;