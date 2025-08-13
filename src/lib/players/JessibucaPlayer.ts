import EventEmitter from "@ct/eventemitter3";
import loadPlayer from "../utils/loadPlayer";
import { VideoEvents } from "../constants";
import { IVideoPlayer } from "../interface";
import SpeedAccumulator from "../utils/SpeedAccumulator";

class JessibucaPlayer extends EventEmitter implements IVideoPlayer {

  private player: JessibucaPro | undefined;
  private subContainer: HTMLDivElement | null;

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
    this.subContainer = document.createElement('div');
    this.containerElement.appendChild(this.subContainer);

    this.speedAccumulator = new SpeedAccumulator(10, (stats) => {
      this.emit(VideoEvents.SignalStrengthUpdate, stats);
    })
  }

  private async createPlayer() {
    await loadPlayer('jessibuca-pro', this.publicPath);
    if (this.player) {
      await this.destory();
    }

    if (!this.subContainer) { // may be destoried during loading player package
      //throw new Error('Player already be destoried');
      this.subContainer = document.createElement('div');
      this.subContainer.style.width = '100%';
      this.subContainer.style.height = '100%';
      this.containerElement.appendChild(this.subContainer);
    }

    this.player = new JessibucaPro({
      decoder: `${this.publicPath}js/decoder-pro.js`,
      container: this.subContainer!,
      isFlv: true,
      hiddenAutoPause: false, // implement this feature together with other players in UniversalPlayer
      //useSIMD: true,
      //useMSE: true,
      //useWCS: true,
      isNotMute: !this.presetMuted,
      isFullResize: true,
      aspectRatio: '16:9',
    });
    this.player.cancelMute();
    this.player.setVolume(this.presetVolume);

    this.player.on(JessibucaPro.EVENTS.load, () => {
      if (this.isPaused) {
        // show loading when start resume
        this.emit(VideoEvents.Loading);
        this.isPaused = false;
      }
    });

    this.player.on(JessibucaPro.EVENTS.play, () => {
      this.emit(VideoEvents.Play);
      this.player?.cancelMute();
      this.player?.audioResume();
      this.player?.setVolume(this.presetVolume);
    });

    this.player.on(JessibucaPro.EVENTS.pause, () => {
      this.isPaused = true;
      this.emit(VideoEvents.Pause);
    });

    this.player.on(JessibucaPro.EVENTS.error, (err) => {
      this.emit(VideoEvents.Error, err);
    });

    this.player.on(JessibucaPro.EVENTS.mute, (flag: boolean) => {
      // console.log(`flag: ${flag}, ${this.player?.isPlaying()}`);
      if (this.player?.isPlaying()) {
        this.emit(VideoEvents.MutedChange, flag);
      }
    });

    this.player.on(JessibucaPro.EVENTS.audioResumeState, (opt) => {
       //console.log('audioResumeState', opt);
      // in case user interact with the document first
      if (opt.isRunning === false) {
        this.emit(VideoEvents.MutedChange, true);
      }
      if (!opt.isRunning && opt.state == 'suspended') {
        //this.player?.cancelMute();
        //this.player?.audioResume();
        //this.player?.setVolume(this.presetVolume);
          const ctx = new AudioContext();
          //console.log('ctx', ctx);
          if (ctx.state === 'suspended') {
            ctx.resume();
            if (this.player) {
            this.player.mute();
            this.player.play(this.src);
              this.emit(VideoEvents.AudioResume, opt);
            }
          }
      }
      /*if (opt.isRunning) {
        this.player?.cancelMute();
        this.player?.audioResume();
        this.player?.setVolume(this.presetVolume);
      }*/
      //this.emit(VideoEvents.AudioResume, opt);
    });

    this.player.on(JessibucaPro.EVENTS.kBps, (value: number) => {
      // console.log('kBps', value);
      this.speedAccumulator.push(Number(value));
    });

    this.player.on(JessibucaPro.EVENTS.visibilityChange, (value: boolean) => {
      if (value === true) {
        // 窗口显示
        this.player?.setVolume(this.presetVolume);
        if (!document.hidden) {
          this.resumePlayerIfNeeded();
          console.warn('[Jessibuca] visibilityChange: Focus');
        }
        this.player?.cancelMute();
      } else {
        // 窗口隐藏
        console.warn('[Jessibuca] visibilityChange: Hidden');
        /*if (this.player && this.player.isPlaying()) {
          this.player?.cancelMute();
          this.player?.setVolume(this.presetVolume);
        }*/
      }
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
      throw new Error('Player not ready yet or destoried');
    }
    if (!this.player.isLoading() && (!this.player.isPlaying() || this.player.isPause())) {
      console.log(this.src);
      await this.player.play(this.src).catch(async (err: any)=>{
        if (err.name == 'NotAllowedError') {
          this.emit(VideoEvents.UC_BROWSER_PLAY);
        } else {
          await this.resumePlayerIfNeeded();
        }
      });
    }
  }

  public async pause() {
    if (!this.player) {
      throw new Error('Player not ready yet or destoried')
    }
    if (this.player && this.player.isPlaying() && !this.player.isLoading()) {
      await this.player.pause(false);
    }
  }

  public async destory() {
    if (this.player) {
      await this.player.destroy();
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
      } else {
        this.player.cancelMute();
      }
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

  public getPlayer() {
	  return this.player;
  }

  public async resumePlayerIfNeeded() {
    if (!this.player) {
      await this.createPlayer();
    }

    try {
      console.log('[Jessibuca] Attempting resume...');
      await this.player?.play();
    } catch (e) {
      console.warn('[Jessibuca] Resume failed, recreating player...');
      this.createPlayer();
    }

    // Resume Web Audio if suspended (iOS Safari)
    /*if (typeof window.AudioContext !== 'undefined') {
      try {
        const ctx = new AudioContext();
        if (ctx.state === 'suspended') {
          ctx.resume().then(() => console.log('[Jessibuca] AudioContext resumed'));
        }
      } catch (e) {
        console.warn('[Jessibuca] AudioContext resume failed');
      }
    }*/
  };

}

export default JessibucaPlayer;