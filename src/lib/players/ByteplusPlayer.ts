import loadPlayer from "../utils/loadPlayer";
import { AUDIO_CHECK_INTERVAL_MS, VideoEvents } from "../constants";
import { IVideoPlayer } from "../interface";
import BasePlayer from "../core/BasePlayer";
// Types from global ambient declaration
type VePlayerInstance = import('../../@types/veplayer-global').VePlayerInstance;
//import VePlayer from '@byteplus/veplayer';
//import '@byteplus/veplayer/index.min.css';

class ByteplusPlayer extends BasePlayer implements IVideoPlayer {

  private player: VePlayerInstance | undefined;
  private subContainer: HTMLDivElement | null;
  // removed: legacy videoContainer/canvas pipe

  private src: string = '';

  // removed: local pause tracking not used

  private alreadyProcessStateFiveWhenIsCanvas: boolean = false;
  private intervalId: number | null = null;

  constructor(
    private publicPath: string,
    private containerElement: HTMLDivElement,
    private useSoftDecoding: boolean = false,
  ) {
    super();
    this.subContainer = document.createElement('div');
    this.containerElement.appendChild(this.subContainer);
    // no-op
  }

  private async createPlayer(mute: boolean = false) {
    await loadPlayer('VePlayer', this.publicPath);
    if (this.player) {
      await this.destory();
    }
	//alert('create input params'+mute);
    if (!this.subContainer) { // may be destoried during loading player package
      //throw new Error('Player already be destoried');
      this.subContainer = document.createElement('div');
      this.subContainer.style.width = '100%';
      this.subContainer.style.height = '100%';
      this.containerElement.appendChild(this.subContainer);
      // no-op
    }

    // Ensure the container has an id for VePlayer constructor API
    if (!this.subContainer.id) {
      this.subContainer.id = `veplayer-${Math.random().toString(36).slice(2)}`;
    }
    this.player = new window.VePlayer({
      id: this.subContainer.id,
      url: this.src,
      controls: false,
      muted: !this.presetMuted,
      isLive: true,
      useSoftDecoding: this.useSoftDecoding,
      decodeType: this.useSoftDecoding ? 'software' : 'hardware',
      degradation: this.useSoftDecoding ? 'soft-first' : false,
      codec: this.useSoftDecoding ? 'h264' : 'h264',
      streamType: 'flv',
      type: 'flv',
      videoAttributes: { controls: false },
      marginControls: false,
      flv: { enableLowLatency: true, lowLatency: { enableFrameChasing: true } },
      preloadTime: 3,
      useMMS: true,
      flvOptions: { enableStashBuffer: false, stashInitialSize: 128 },
      isMobile: false,
      closeVideoClick: true,
      closeVideoDblclick: true,
      fullscreen: { disable: true },
      videoFillMode: 'cover',
      // vodLogOpts can be configured by integrator if needed
    });
    this.player.on('play', () => {
      console.log('Playback started');
      this.emit(VideoEvents.Play);
      //this.player.muted = false;
    });
    /* no-op */
      
    this.player.on('pause', () => {
      console.log('Playback paused');
      this.emit(VideoEvents.Pause);
    });

    this.player.on('ended', () => {
      this.emit(VideoEvents.Pause);
    });
    //this.player.on('autoplay_failed', (event: any) => {
      //this.player.play();
    //});
      
    this.player.on('error', (error: any) => {
      console.error('Playback error:', error);
      // soft fallback: if codec is unsupported, try software decoding by recreating
      const message = String(error && (error.message || error) || '').toLowerCase();
      const unsupported = message.includes('not supported') || message.includes('unsupported');
      if (unsupported && !this.useSoftDecoding) {
        // switch to software decoding path and retry once
        (async () => {
          try {
            this.useSoftDecoding = true;
            const current = this.src;
            await this.destory();
            await this.createPlayer(true);
            await this.setSrc(current);
            await this.play();
          } catch (e) {
            console.warn('Fallback to software decoding failed', e);
          }
        })();
      }
    });

    //this.player.player.volume = this.presetVolume;
    //this.player.setVolume(this.presetVolume);
    this.player.volume = this.presetVolume;
    //this.player.player.play();
    if (mute) {
      this.player.muted = true;
    }
    
    if (!this.intervalId && !this.alreadyProcessStateFiveWhenIsCanvas && typeof (this.player as any).state !== 'undefined') {
      this.intervalId = setInterval(async () => {
        const p: any = this.player;
        if (p && typeof p.state !== 'undefined') {
          if (p.state == 5 || (p.state == 4 && p.paused)) {
            if (this.useSoftDecoding) {
              this.emit(VideoEvents.UC_BROWSER_PLAY);
              this.alreadyProcessStateFiveWhenIsCanvas = true;
              if (this.intervalId) {
                clearInterval(this.intervalId);
                this.intervalId = null;
              }
            }
            if (!this.alreadyProcessStateFiveWhenIsCanvas) {
              if (this.intervalId) {
                clearInterval(this.intervalId);
                this.intervalId = null;
              }
              await this.destory();
              await this.createPlayer(true);
              const pr = (this.player as any)?.play?.();
              if (pr && typeof pr.then === 'function') try { await pr; } catch {}
            }
          } else if (p.state == 6) {
            if (this.intervalId) {
              clearInterval(this.intervalId);
              this.intervalId = null;
            }
          }
        }
      }, AUDIO_CHECK_INTERVAL_MS);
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
    try {
      const r = this.player.play ? this.player.play.call(this.player) : undefined;
      if (r && typeof (r as any).then === 'function') {
        await (r as Promise<void>);
      }
    } catch (err: any) {
      if (err?.name === 'NotAllowedError') {
        this.emit(VideoEvents.UC_BROWSER_PLAY);
      } else {
        throw err;
      }
    }
  }

  public async pause() {
    if (!this.player) {
      throw new Error('Player not ready yet or destoried')
    }
    if (this.player) {
      if (typeof this.player.pause === 'function') {
        await this.player.pause();
      }
    }
  }

  public async destory() {
    if (this.player) {
			try {
				const p: any = this.player;
				if (p && typeof p.pause === 'function') {
					const r = p.pause();
					if (r && typeof r.then === 'function') await r;
				}
			} catch {}
			try {
				const p: any = this.player;
				if (p && typeof p.destroy === 'function') {
					const r = p.destroy();
					if (r && typeof r.then === 'function') await r;
				}
			} catch {}
        //await this.player.player?.destroy();
      	this.player = undefined;
    }
    if (this.subContainer) {
      this.subContainer.remove();
      this.subContainer = null;
    }
    /* no-op */
  }

  public destroy() {
    this.destory();
  }

  /**
   * audio track related
   */

  public getMuted() {
    if (this.player) {
		if (this.player.volume == 0) {
			return this.player.muted;
		}
		return this.player.muted;
    } else {
      return this.presetMuted;
    }
  }

  public setMuted(value: boolean) {
    if (this.player) {
      if (value) {
        this.player.volume = 0;
		this.player.muted = true;
      } else {
        this.player.volume = this.presetVolume;
		this.player.muted = false;
		//this.player.volume = 1;
      }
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

  // removed: unused getVEPlayerVideoElement()

  // removed: canvas helpers
}

export default ByteplusPlayer;
