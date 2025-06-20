import EventEmitter from "@ct/eventemitter3";
import loadPlayer from "../utils/loadPlayer";
import { VideoEvents } from "../constants";
import { IVideoPlayer } from "../interface";
import SpeedAccumulator from "../utils/SpeedAccumulator";

class MpegtsPlayer extends EventEmitter implements IVideoPlayer {

  private player: mpegts.Player | undefined;
  private videoElement: HTMLVideoElement | null;

  private src: string = '';

  private isPaused: boolean = false;

  private presetMuted: boolean = false; // allow preset muted value before player init
  private presetVolume: number = 1;

  private speedAccumulator: SpeedAccumulator;

  private alreadyProcessStateFiveWhenIsCanvas: boolean = false;
  private intervalId: number | null = null;

  constructor(
    private publicPath: string,
    private containerElement: HTMLDivElement
  ) {
    super();
    this.videoElement = document.createElement('video');
    this.videoElement.style.width = '100%';
    this.videoElement.style.height = '100%';
    this.containerElement.appendChild(this.videoElement);

    this.speedAccumulator = new SpeedAccumulator(10, (stats) => {
      this.emit(VideoEvents.SignalStrengthUpdate, stats);
    })
  }

  private async createPlayer(mute: boolean = false) {
    await loadPlayer('mpegts', this.publicPath);

    /*if (!this.videoElement) { // may be destoried during loading player package
      throw new Error('Player already be destoried');
    }*/

    if (this.player) {
      this.player.destroy();
    }

    if (!this.videoElement) {
      this.videoElement = document.createElement('video');
      this.videoElement.style.width = '100%';
      this.videoElement.style.height = '100%';
      this.containerElement.appendChild(this.videoElement);
    }

    this.player = mpegts.createPlayer({
      type: 'flv', // 'mp4',
      isLive: true,
      cors: true,
      url: this.src,

    }, {
      enableWorker: true,
      liveBufferLatencyChasing: true,
      isLive: true,
      liveBufferLatencyMaxLatency: 2.5,
      autoCleanupSourceBuffer: true,
      fixAudioTimestampGap: true,
      enableWorkerForMSE: true,
      liveSync: true,
      liveSyncMaxLatency: 2.5,
    });

    this.player.on(mpegts.Events.ERROR, (err) => {
      this.emit(VideoEvents.Error, err);
    })

    this.player.on(mpegts.Events.STATISTICS_INFO, (info: mpegts.MSEPlayerStatisticsInfo) => {
      // console.log('STATISTICS_INFO:', info);
      if (typeof info.speed === 'number') {
        this.speedAccumulator.push(info.speed);
      }
    })

    this.player.attachMediaElement(this.videoElement!);
    this.player.load();
    if (mute) {
      this.player.muted = true;
    } else {
      this.player.muted = this.presetMuted;
    }
    this.player.volume = this.presetVolume;

    if (!this.intervalId && !this.alreadyProcessStateFiveWhenIsCanvas) {
      this.intervalId = setInterval(async () => {
        const ctx = new AudioContext();
        console.log('ctx', ctx);
        console.log('ctx.state', ctx.state);
        if (ctx.state === 'suspended') {
          ctx.resume();
          if (!this.alreadyProcessStateFiveWhenIsCanvas) {
            if (this.intervalId) {
              clearInterval(this.intervalId);
              this.intervalId = null;
            }
            this.alreadyProcessStateFiveWhenIsCanvas = true;
            //await this.destory();
            //await this.createPlayer(true);
            if (this.player) {
              this.player.muted = true;
              await this.player.play();
              this.emit(VideoEvents.MutedChange);
            }
          } else {
            console.log('Player is playing');
            if (this.intervalId) {
              clearInterval(this.intervalId);
              this.intervalId = null;
            }
          }
        } else {
          if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
          }
        }
      }, 3000);
    }
  }

  public async setSrc(url: string) {
    this.src = url;
    this.emit(VideoEvents.Loading);
    await this.createPlayer(false);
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

  public getPlayer() {
	  return this.player;
  }

  /**
   * Signal strength
   */
  public getSignalStrength() {
    return this.speedAccumulator.getSignalStrength();
  }

}

export default MpegtsPlayer;