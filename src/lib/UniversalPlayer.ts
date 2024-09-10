import { IVideoPlayer } from "./interface";
import JessibucaPlayer from "./players/JessibucaPlayer";
import MpegtsPlayer from "./players/MpegtsPlayer";
import NanoStreamPlayer from "./players/NanoStreamPlayer";
import StreamConfigAdapter from "./StreamConfigAdapter";

export type PlayerType = "nano" | "mpegts" | "jessibuca" | "none";

/**
 * todo:
 * pause video when hided background
 * switch to backup line
 * signal detect
 */
class UniversalPlayer {
  private player: IVideoPlayer;
  private vid: string | undefined;
  private visibilityHandler: () => void;

  constructor(
    private publicPath: string,
    private containerElement: HTMLDivElement,
    private streamConfigAdapter: StreamConfigAdapter,
    private forcePlayer: PlayerType = "none"
  ) {
    switch (this.forcePlayer) {
      case "nano":
        this.player = new NanoStreamPlayer(this.publicPath, this.containerElement);
        break;
      case "mpegts":
        this.player = new MpegtsPlayer(this.publicPath, this.containerElement);
        break;
      case "jessibuca":
        this.player = new JessibucaPlayer(this.publicPath, this.containerElement);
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
            this.player = new MpegtsPlayer(this.publicPath, this.containerElement);
          }
        }
    }

    this.visibilityHandler = () => {
      if (document.hidden) {
        this.player.pause();
      } else {
        this.player.play().catch((e) => {
          console.log('resume fail', e);
        })
      }
    }

    document.removeEventListener('visibilitychange', this.visibilityHandler);
    document.addEventListener('visibilitychange', this.visibilityHandler);
  }

  public getPlayer() {
    return this.player;
  }

  public async setVid(vid: string) {
    this.vid = vid;
    if (this.player instanceof NanoStreamPlayer) {
      await this.player.setSrc(this.streamConfigAdapter.getNanoConfig(vid), vid);
    } else if (this.player instanceof JessibucaPlayer || this.player instanceof MpegtsPlayer) {
      const flvEntries = this.streamConfigAdapter.getFlvEntries(vid)
      await this.player.setSrc(flvEntries[0]);
    }
  }

  public getVid() {
    return this.vid;
  }

  public destory() {
    this.player.destory();
    document.removeEventListener('visibilitychange', this.visibilityHandler);
  }
}

export default UniversalPlayer;