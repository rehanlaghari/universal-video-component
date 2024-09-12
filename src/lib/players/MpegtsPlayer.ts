import EventEmitter from "@ct/eventemitter3";
import loadPlayer from "../loadPlayer";
import { VideoEvents } from "../constants";
import { IVideoPlayer } from "../interface";

class MpegtsPlayer extends EventEmitter implements IVideoPlayer {

  private player: mpegts.Player | undefined;
  private videoElement: HTMLVideoElement | null;

  private src: string = '';

  private isPaused: boolean = false;

  private presetMuted: boolean = false; // allow preset muted value before player init
  private presetVolume: number = 1;

  private speedRecords: number[] = [];
  private signalStrength: number = 4; // 0 ~ 4

  constructor(
    private publicPath: string,
    private containerElement: HTMLDivElement
  ) {
    super();
    this.videoElement = document.createElement('video');
    this.videoElement.style.width = '100%';
    this.videoElement.style.height = '100%';
    this.containerElement.appendChild(this.videoElement);
  }

  private async createPlayer() {
    await loadPlayer('mpegts', this.publicPath);

    if (!this.videoElement) { // may be destoried during loading player package
      throw new Error('Player already be destoried');
    }

    if (this.player) {
      this.player.destroy();
    }

    this.player = mpegts.createPlayer({
      type: 'flv', // 'mp4',
      isLive: true,
      cors: true,
      url: this.src,

    }, {
      enableWorker: true,
      liveBufferLatencyChasing: true
    });

    this.player.on(mpegts.Events.ERROR, (err) => {
      this.emit(VideoEvents.Error, err);
    })

    this.player.on(mpegts.Events.STATISTICS_INFO, (info: mpegts.MSEPlayerStatisticsInfo) => {
      // console.log('STATISTICS_INFO:', info);
      if (typeof info.speed === 'number') {
        this.speedRecords.push(info.speed)
      }
      if (this.speedRecords.length === 10) { // calculate every 6 secs
        const sum = this.speedRecords.reduce((acc, num) => acc + num, 0);
        const averageSpeed = sum / this.speedRecords.length;
        // console.log('speed:', averageSpeed);
        this.speedRecords = [];

        this.signalStrength = Math.min(Math.floor(averageSpeed / 80), 4); // assume full speed more than 320 KB/s
        console.log('Signal strengh:', this.signalStrength);
        this.emit(VideoEvents.SignalStrengthUpdate, this.signalStrength);
      }
    })

    this.player.attachMediaElement(this.videoElement!);
    this.player.load();
    this.player.muted = this.presetMuted;
    this.player.volume = this.presetVolume;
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
      // in case user interact with the document first
      // this.player.muted = true;
      this.setMuted(true);
      await this.player.play();
      this.emit(VideoEvents.Play);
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
      this.player.destroy();
      this.player = undefined;
    }
    this.videoElement!.remove();
    this.videoElement = null;
  }

  /**
   * audio track related
   */

  public getMuted() {
    if (this.player) {
      return this.player.muted;
    } else {
      return this.presetMuted;
    }
  }

  public setMuted(value: boolean) {
    if (this.player) {
      this.player.muted = value;
      this.emit(VideoEvents.MutedChange, value);
    } else {
      this.presetMuted = value;
    }
  }

  public getVolume() {
    if (this.player) {
      return this.player.volume;
    } else {
      return this.presetVolume;
    }
  }

  public setVolume(value: number) {
    if (this.player) {
      this.player.volume = value;
      this.emit(VideoEvents.VolumeChange, value);
    } else {
      this.presetVolume = value;
    }
  }

}

export default MpegtsPlayer;