declare class NanoPlayer {
	constructor(playerDivId: string);
	capabilities: Array<string>;
	coreversion: string;
	id: string;
	type: string;
	version: string;
	viewversion: string;
	public destroy(): void;
	public mute(): void;
	public unmute(): void;
	public pause(): void;
	public play(): void;
	public setup(config: nano.Config): Promise<nano.Config | number>;
	public setVolume(volume: number);
	public switchStream(index: number): Promise<nano.Config | number>;
	public updateSource(source: nano.Source): Promise<nano.Config | number>;
}

declare namespace nano {
	interface Config {
		source?: Source;
		playback?: Playback;
		style?: Style;
		events?: Events;
		tweaks?: Tweaks;
		metrics?: Metrics;
	}

	interface Entry {
		index: number;
		label?: string;
		tag?: string;
		info?: {
			bitrate: number;
			width: number;
			height: number;
			framerate: number;
		};
		hls?: string;
		h5live?: {
			server: {
				websocket: string;
				progressive?: string;
				hls: string;
			};
			token?: string;
			rtmp?: {
				url: string;
				streamname: string;
			};
			security?: {
				token: string;
				expires: string;
				options: string;
				tag: string;
			};
			params?: Object;
		};
		bintu?: {
			streamid: string;
			apiurl?: string;
		};
	}

	interface Source {
		entries?: Array<Entry>;
		startIndex?: string;
		options?: {
			switch?: {
				method?: string;
				pauseOnError?: boolean;
				forcePlay?: boolean;
				fastStart?: boolean;
				timeout?: number;
				tag?: string;
			};
			adaption?: {
				rule?: string;
			};
		};
	}

	interface Playback {
		autoplay: boolean;
		automute?: boolean;
		muted?: boolean;
		metadata?: boolean;
		forceTech?: string;
		flashplayer?: string;
		videoId?: string;
		keepConnection?: boolean;
		allowSafariHlsFallback?: boolean;
		reconnect?: {
			minDelay: number;
			maxDelay: number;
			delaySteps: number;
			maxRetries: number;
		};
		timeouts?: {
			loading: number;
			buffering: number;
			connecting: number;
		};
	}

	interface Style {
		width?: string;
		height?: string;
		aspectratio?: string;
		controls?: boolean;
		interactive?: boolean;
		view?: boolean;
		scaling?: string;
		keepFrame?: boolean;
		displayAudioOnly?: boolean;
		audioPlayer?: boolean;
		displayMutedAutoplay?: boolean;
		fullScreenControl?: boolean;
		backgroundColor?: string;
	}

	interface Events {
		onReady?: Function;
		onPlay?: Function;
		onPause?: Function;
		onLoading?: Function;
		onStartBuffering?: Function;
		onStopBuffering?: Function;
		onError?: Function;
		onStats?: Function;
		onMetaData?: Function;
		onMute?: Function;
		onUnmute?: Function;
		onVolumeChange?: Function;
		onStreamInfo?: Function;
		onStreamInfoUpdate?: Function;
		onWarning?: Function;
		onDestroy?: Function;
		onUpdateSourceInit?: Function;
		onUpdateSourceSuccess?: Function;
		onUpdateSourceFail?: Function;
		onUpdateSourceAbort?: Function;
		onSwitchStreamInit?: Function;
		onSwitchStreamSuccess?: Function;
		onSwitchStreamFail?: Function;
		onSwitchStreamAbort?: Function;
	}

	interface Tweaks {
		buffer?: {
			min: number;
			start: number;
			target: number;
			limit: number;
			max: number;
		};
		bufferDynamic?: {
			offsetThreshold: number;
			offsetStep: number;
			cooldownTime: number;
		};
	}

	interface Metrics {
		accountId: string;
		accountKey: string;
		userId?: string;
		eventId?: string;
		statsInterval?: number;
		customField?: string;
	}
}
