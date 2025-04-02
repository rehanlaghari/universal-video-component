import EventEmitter from "@ct/eventemitter3";
import loadPlayer from "../utils/loadPlayer";
import { VideoEvents } from "../constants";
import { IVideoPlayer } from "../interface";
import SpeedAccumulator from "../utils/SpeedAccumulator";

declare global {
    interface Window {
      JSMpeg: any;
    }
}

class JSMpegPlayer extends EventEmitter implements IVideoPlayer {

  private player: any | undefined;
  private videoElement: any | null;
  private bgVideo!: HTMLElement | null;

  private src: string = '';

  private isPaused: boolean = false;

  private presetMuted: boolean = false; // allow preset muted value before player init
  private presetVolume: number = 1;

  private speedAccumulator: SpeedAccumulator;

  constructor(
    private publicPath: string,
    private containerElement: HTMLDivElement
  ) {
    super();
    this.bgVideo = document.createElement('div');
    this.bgVideo.style.width = '100%';
    this.bgVideo.style.height = '100%';
    //this.bgVideo.setAttribute('data-disable-gl', 'true');
    //this.bgVideo.setAttribute('data-http-streaming', 'true');
    //this.bgVideo.setAttribute('data-pause-when-hidden', 'false');
    this.containerElement.appendChild(this.bgVideo);

    this.speedAccumulator = new SpeedAccumulator(10, (stats) => {
      this.emit(VideoEvents.SignalStrengthUpdate, stats);
    })
  }

  private async createPlayer() {
    await loadPlayer('jsmpeg', this.publicPath);

    if (!this.bgVideo) { // may be destoried during loading player package
      throw new Error('Player already be destoried');
    }

    if (this.player) {
      this.player.destroy();
    }
    this.bgVideo.setAttribute('data-url', this.src);
    console.log('this.src', this.src);
    this.videoElement = new window.JSMpeg.VideoElement(this.bgVideo, this.src, {
        autoplay: false,
        loop: false,
        video: true,
        audio: true,
        disableGl: true,
        //onPlay: this.playHandlerBinded,
        //onPause: () => console.log('Video paused'),
    });

    /*this.player = mpegts.createPlayer({
      type: 'flv', // 'mp4',
      isLive: true,
      cors: true,
      url: this.src,

    }, {
      enableWorker: true,
      liveBufferLatencyChasing: true
    });*/

    /*this.player.on(mpegts.Events.ERROR, (err: any) => {
      this.emit(VideoEvents.Error, err);
    })

    this.player.on(mpegts.Events.STATISTICS_INFO, (info: mpegts.MSEPlayerStatisticsInfo) => {
      // console.log('STATISTICS_INFO:', info);
      if (typeof info.speed === 'number') {
        this.speedAccumulator.push(info.speed);
      }
    })*/
    this.player = this.videoElement.player;
    //this.player.muted = this.presetMuted;
    console.log('this JSMpeg Player: ', this.videoElement.player);
    if (this.presetMuted) {
        this.player.setVolume(0);
    } else {
        this.player.setVolume(this.presetVolume);
    }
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

    if (this.isPaused) {
      // show loading when start resume
      this.emit(VideoEvents.Loading);
      this.isPaused = false;
    }

    try {
      await this.player.play();
      this.emit(VideoEvents.Play);
    } catch (err) {
      console.log(err);
      try {
        // in case user interact with the document first
        // this.player.muted = true;
        this.setMuted(true);
        await this.player.play();
        this.emit(VideoEvents.Play);
      } catch(e){
        throw new Error('Unable to play:' + this.src);
      }
    }
  }

  public pause() {
    if (this.player) {
      this.player.pause();
      this.isPaused = true;
      this.emit(VideoEvents.Pause);
    }
  }

  public destory() {
    if (this.player) {
        this.player.pause();
        this.player.destroy();
        this.player = undefined;
    }
    this.bgVideo!.remove();
    //this.videoElement!.remove();
    this.bgVideo = null;
    this.videoElement = null;
  }

  /**
   * audio track related
   */

  public getMuted() {
    if (this.player) {
        return this.player.getVolume() === 0;
    } else {
        return this.presetMuted;
    }
  }

  public setMuted(value: boolean) {
    if (this.player) {
      if (value) {
        this.player.setVolume(0);
        this.presetMuted = value;
      }
      this.emit(VideoEvents.MutedChange, value);
    } else {
      this.presetMuted = value;
    }
  }

  public getVolume() {
    if (this.player) {
      return this.player.getVolume();
    } else {
      return this.presetVolume;
    }
  }

  public setVolume(value: number) {
    if (this.player) {
      this.player.setVolume(value);
      this.presetVolume = value;
      this.emit(VideoEvents.VolumeChange, value);
    } else {
      this.presetVolume = value;
    }
  }

  /**
   * Signal strength
   */
  public getSignalStrength() {
    return this.speedAccumulator.getSignalStrength();
  }

}

export default JSMpegPlayer;