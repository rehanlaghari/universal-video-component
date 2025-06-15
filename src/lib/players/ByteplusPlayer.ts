import EventEmitter from "@ct/eventemitter3";
import loadPlayer from "../utils/loadPlayer";
import { VideoEvents } from "../constants";
import { IVideoPlayer } from "../interface";
import SpeedAccumulator from "../utils/SpeedAccumulator";
//import VePlayer from '@byteplus/veplayer';
//import '@byteplus/veplayer/index.min.css';

class ByteplusPlayer extends EventEmitter implements IVideoPlayer {

  private player: any | undefined;
  private subContainer: HTMLDivElement | null;
  private videoContainer: HTMLDivElement | null;

  private src: string = '';

  private isPaused: boolean = false;

  private presetMuted: boolean = false; // allow preset muted value before player init
  private presetVolume: number = 1;

  private speedAccumulator: SpeedAccumulator;

  private canvasElement: HTMLCanvasElement | null = null;
  private canvasContext: CanvasRenderingContext2D | null = null;
  private animationFrameId: number | null = null;
  private videoElement: HTMLVideoElement | null = null;
  private alreadyProcessStateFiveWhenIsCanvas: boolean = false;
  private intervalId: number | null = null;

  constructor(
    private publicPath: string,
    private containerElement: HTMLDivElement,
    private isCanvas: boolean = false,
  ) {
    super();
    this.subContainer = document.createElement('div');
    this.containerElement.appendChild(this.subContainer);

    this.speedAccumulator = new SpeedAccumulator(10, (stats) => {
      this.emit(VideoEvents.SignalStrengthUpdate, stats);
    });
    this.videoContainer = null;
    /*this.createCanvas();
    this.videoContainer = null;
    alert('this.isCanvas' + this.isCanvas);
    if (this.isCanvas) {
      this.videoContainer = document.createElement('div');
      this.containerElement.appendChild(this.videoContainer);
    }*/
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
      //this.createCanvas();
      this.videoContainer = null;
      /*if (this.isCanvas) {
        this.videoContainer = document.createElement('div');
      }*/
    }

    this.player = await window.VePlayer.createLivePlayer({
      //el: this.isCanvas ? this.videoContainer : this.subContainer,
      el: this.subContainer,
      url: this.src,
      autoplay: false,
      //autoplay: {
      //	muted: true
      //},
      controls: false,
      //control: false,
      muted: !this.presetMuted,
      //muted: true,
      //autoplayMuted: true,
      //fluid: true,
      isLive: true,
      enableH265Degrade: this.isCanvas,
      //enableH264Degrade: this.isCanvas,
      useSoftDecoding: this.isCanvas,
      decodeType: this.isCanvas ? 'software' : 'hardware',
      degradation: this.isCanvas ? 'soft-first' : false,
      codec: this.isCanvas ? 'h265' : 'h264',
      //width: '100%', 
      //height: '100%',
      streamType: 'flv',
      videoAttributes: {
        controls: false,
      },
      marginControls: false,
      flv: {
        enableLowLatency: true,
        lowLatency: {
          enableFrameChasing: true
        }
      },
      type: 'flv',
      preloadTime: 3,
      useMMS: true,
      flvOptions: {
        enableStashBuffer: false,
        stashInitialSize: 128,
      },
      isMobile: false,
      closeVideoClick: true,
      closeVideoDblclick: true,
      fullscreen: {
        disable: true,
      },
      //enableDegradeMuteAutoplay: true,
    });
    this.player.on('play', () => {
      console.log('Playback started');
      this.emit(VideoEvents.Play);
      //this.player.muted = false;
    });
    /*this.videoElement = null
    if (this.isCanvas && this.videoContainer) {
      this.videoElement = await this.getVEPlayerVideoElement();
    }*/
      
    this.player.on('pause', () => {
      //this.player.play();
      //this.player.muted = true;
      console.log('Playback paused');
      this.emit(VideoEvents.Pause);
    });

    this.player.on('ended', () => {
      alert('Playback ended')
      //this.player.play();
      //this.player.muted = true;
    });
    //this.player.on('autoplay_failed', (event: any) => {
      //this.player.play();
    //});
      
    this.player.on('error', (error: any) => {
      console.error('Playback error:', error);
    });

    //this.player.player.volume = this.presetVolume;
    //this.player.setVolume(this.presetVolume);
    this.player.volume = this.presetVolume;
    //this.player.player.play();
    if (mute) {
      this.player.muted = true;
    }
    
    if (!this.intervalId && !this.alreadyProcessStateFiveWhenIsCanvas) {
      this.intervalId = setInterval(async () => {
        if (this.player && this.player.state) {
          if (this.player.state == 5) {
            if (this.isCanvas) {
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
              await this.player.play();
            }
          } else {
            console.log('Player is playing');
            if (this.player.muted) {
              this.emit(VideoEvents.MutedChange);
            }
            if (this.intervalId) {
              clearInterval(this.intervalId);
              this.intervalId = null;
            }
          }
        } else {
          console.warn('VePlayer instance is not available');
        }
      }, 3000);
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
    //await this.player.player.play();
	await this.player.play().catch((err: any)=>{
      console.warn('eddie play error', err);
      if (err.name == 'NotAllowError') {
        this.emit(VideoEvents.UC_BROWSER_PLAY);
      }
    });
  //if (this.isCanvas && this.videoContainer && this.videoElement) {
  //  this.startDrawingLoop()
  //}
	//this.player.muted = false;
	this.isPaused = false;
  }

  public async pause() {
    if (!this.player) {
      throw new Error('Player not ready yet or destoried')
    }
    if (this.player) {
      await this.player.pause();
	    this.isPaused = true;
      //if (this.isCanvas && this.videoContainer && this.videoElement) {
      //  this.stopDrawingLoop();
      //}
    }
  }

  public async destory() {
    if (this.player) {
		await this.player?.pause();
		await this.player.destroy();
        //await this.player.player?.destroy();
      	this.player = undefined;
    }
    this.subContainer!.remove();
    this.subContainer = null;
    /*if (this.isCanvas && this.videoContainer && this.videoElement) {
      this.videoContainer!.remove();
      this.videoContainer = null;
      this.videoElement!.remove();
      this.videoElement = null;
      this.canvasElement!.remove();
      this.canvasElement = null;
      this.canvasContext = null;
      this.animationFrameId = null;
    }*/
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

  private async getVEPlayerVideoElement(): Promise<HTMLVideoElement | null> {
    return new Promise(resolve => {
      const checkInterval = setInterval(() => {
        //const container = document.getElementById(containerId);
        if (this.videoContainer) {
          const video = this.videoContainer.querySelector('video');
          if (video) {
            clearInterval(checkInterval);
            resolve(video);
          }
        }
      }, 100);
      setTimeout(() => {
        clearInterval(checkInterval);
        resolve(null);
      }, 5000);
    });
  }

  public createCanvas() {
    if (this.isCanvas) {
      this.canvasElement = document.createElement('canvas');
      //this.canvasElement.style.border = '1px solid blue';
      this.subContainer?.appendChild(this.canvasElement);

      this.canvasContext = this.canvasElement.getContext('2d');
      if (!this.canvasContext) {
          console.error('Failed to get 2D rendering context for canvas.');
          return;
      }
    }
  }

  private startDrawingLoop = () => {
      if (!this.videoElement || !this.canvasElement || !this.canvasContext) {
          return;
      }

      this.canvasElement.width = this.videoElement.videoWidth;
      this.canvasElement.height = this.videoElement.videoHeight;

      const drawFrame = () => {
          if (this.videoElement && this.canvasContext && !this.videoElement.paused && !this.videoElement.ended) {
              this.canvasContext.drawImage(this.videoElement, 0, 0, this.canvasElement!.width, this.canvasElement!.height);
              this.animationFrameId = requestAnimationFrame(drawFrame);
          }
      };

      this.animationFrameId = requestAnimationFrame(drawFrame);
  };

  private stopDrawingLoop = () => {
      if (this.animationFrameId !== null) {
          cancelAnimationFrame(this.animationFrameId);
          this.animationFrameId = null;
      }
  };
}

export default ByteplusPlayer;