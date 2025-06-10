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
    }

	console.log('VePlayer is creating.......', window.VePlayer);
	this.player = await window.VePlayer.createLivePlayer({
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
		enableDegradeMuteAutoplay: true,
	})
	this.player.on('play', () => {
		console.log('Playback started');
		this.emit(VideoEvents.Play);
		//this.player.muted = false;
	});
		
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
	this.player.on('autoplay_failed', (event: any) => {
		alert('hello');
		//this.player.play();
	});
		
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
	
	const intervalId = setInterval(async () => {
		if (this.player && this.player.state) {
			if (this.player.state == 5) {
				await this.destory();
				await this.createPlayer(true);
				await this.player.play();
			} else {
				console.log('Player is playing');
			}
		} else {
			console.warn('VePlayer instance is not available');
		}
	}, 3000);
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
	await this.player.play();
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
}

export default ByteplusPlayer;