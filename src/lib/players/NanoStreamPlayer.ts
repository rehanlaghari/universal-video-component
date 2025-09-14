import EventEmitter from "@ct/eventemitter3";
import loadPlayer from "../utils/loadPlayer";
import '../css/NanoDisableOverlay.css';
import { VideoEvents } from "../constants";
import { IVideoPlayer } from "../interface";
import SpeedAccumulator from "../utils/SpeedAccumulator";

let globalNanoIndex = 0;

class NanoStreamPlayer extends EventEmitter implements IVideoPlayer {

  private player: NanoPlayer | undefined;
  private subContainer: HTMLDivElement | null;

  private src: nano.Config | null = null;
  private vid: string | null = null;

  private presetMuted: boolean = false; // allow preset muted value before player init
  private presetVolume: number = 1;

  private lastAvgSpeed: number = 0;
  private speedAccumulator: SpeedAccumulator;

  constructor(
    private publicPath: string,
    private containerElement: HTMLDivElement
  ) {
    super();
    globalNanoIndex++;
    this.subContainer = document.createElement('div');
    this.subContainer.id = `nano-player-${globalNanoIndex}`;
    this.containerElement.appendChild(this.subContainer);

    this.speedAccumulator = new SpeedAccumulator(10, (stats) => {
      this.emit(VideoEvents.SignalStrengthUpdate, stats);
    })
  }

  private async createPlayer() {
    await loadPlayer('NanoPlayer', this.publicPath);

    if (!this.subContainer) { // may be destoried during loading player package
      throw new Error('Player already be destoried');
    }

    if (this.player) {
      this.player.destroy();
    }

    this.player = new NanoPlayer(this.subContainer!.id);

    if (this.src?.playback) {
      this.src.playback.muted = this.presetMuted;
    }

    this.src!.events = {
      onReady: () => {
        this.emit('NANO_READY');
      },
      onLoading: () => {
        this.emit(VideoEvents.Loading);
      },
      onPlay: () => {
        this.emit(VideoEvents.Play);
      },
      onPause: () => {
        this.emit(VideoEvents.Pause);
      },
      onStartBuffering: () => { // for lag
        this.emit(VideoEvents.Loading);
      },
      onStopBuffering: () => { // for lag recovery
        this.emit(VideoEvents.Play);
      },
      onUpdateSourceInit: () => { // for switch vid
        this.emit(VideoEvents.Loading);
      },
      onUpdateSourceSuccess: () => {
        this.emit(VideoEvents.Play);
      },
      onError: (evt: { data: any }) => {
        this.emit(VideoEvents.Error, evt.data);
      },
      onSwitchStreamInit: (evt: { data: any }) => {
        console.log('onSwitchStreamInit', evt.data);
      },
      onSwitchStreamSuccess: (evt: { data: any }) => {
        console.log('onSwitchStreamSuccess', evt.data);
      },
      onMute: () => {
        this.presetMuted = true;
        this.emit(VideoEvents.MutedChange, true);
      },
      onUnmute: () => {
        this.presetMuted = false;
        this.emit(VideoEvents.MutedChange, false);
      },
      onVolumeChange: (evt: { data: { volume: number } }) => {
        this.presetVolume = evt.data.volume;
        this.emit(VideoEvents.VolumeChange, evt.data.volume);
      },
      onStats: (evt: { data: { stats: { bitrate: { avg: number } } } }) => {
        // console.log('onStats:', evt.data);
        // console.log('onStats:', evt.data.stats.bitrate.avg);
        if (evt.data.stats.bitrate.avg !== this.lastAvgSpeed) {
          this.lastAvgSpeed = evt.data.stats.bitrate.avg;
          this.speedAccumulator.push(this.lastAvgSpeed / 8192); // convert bit/s to KB/s
        }
      }
    }

    await this.player.setup(this.src!);
    this.player.setVolume(this.presetVolume);

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Nano player cannot be ready'));
      }, 10000);
      this.once('NANO_READY', () => {
        clearTimeout(timeout);
        resolve(this.player);
      });
    });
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

  public play() {
    if (!this.player) {
      throw new Error('Player not ready yet or destoried')
    }
    try {
      this.player.play();
      // return Promise.resolve();
    } catch (err) {
      console.log(err);
      // in case user interact with the document first
      this.player.mute();
      this.player.play();
      // return Promise.resolve();
    }

    return new Promise<void>((resolve) => {
      this.once(VideoEvents.Play, () => {
        resolve();
      })
    })
  }

  public pause() {
    if (this.player) {
      this.player.pause();
    }
  }

  public async switchStream(index: number) {
    if (this.player) {
      await this.player.switchStream(index);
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

  public destroy() {
    this.destory();
  }

  /**
   * audio track related
   */

  public getMuted() {
    return this.presetMuted;
  }

  public setMuted(value: boolean) {
    if (this.player) {
      if (value) {
        this.player.mute();
      } else {
        this.player.unmute();
      }
    } else {
      this.presetMuted = value;
    }
  }

  public getVolume() {
    return this.presetVolume;
  }

  public setVolume(value: number) {
    if (this.player) {
      this.player.setVolume(value);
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

  public getPlayer() {
	  return this.player;
  }
}

export default NanoStreamPlayer;
