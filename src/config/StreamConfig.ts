export type Engine = 'nano' | 'byteplus' | 'theo';

export type ByteplusDefaults = {
  resolution?: number; // 0 | 1
  greenscreen?: number; // 0..99
};

export interface ByteplusConfig {
  flvTemplate: string; // e.g. https://live.example.com/live/VID-{resolution}-{greenscreen}.flv
  defaults?: ByteplusDefaults;
}

// THEOplayer typed configs
export interface TheoPlayerGlobalConfig {
  license: string;
  libraryLocation?: string;
}

export interface TheoConnectOptions {
  disableAudio?: boolean;
  layer?: { maxHeight?: number };
  forcePlayoutDelay?: { min?: number; max?: number };
}

export interface TheoMillicastSource {
  type: 'millicast';
  src: string; // publication name
  streamAccountId: string;
  subscriberToken?: string;
  connectOptions?: TheoConnectOptions;
}

export type TheoUrlSource = {
  src: string; // e.g. HLS/DASH URL
  type?: string; // e.g. 'application/x-mpegURL' | 'application/dash+xml'
  // Allow additional THEO-specific source fields transparently
  [key: string]: unknown;
};

export type TheoSource = TheoMillicastSource | TheoUrlSource;

export interface TheoConfig {
  // Preferred: provide full sources array directly compatible with THEOplayer
  sources?: TheoSource[];
  // Convenience: simple single-source definition
  src?: string;
  type?: string;
}

export interface StreamEntry {
  vid: string;
  engine: Engine;
  previewImage?: string;
  // For nano: lightweight info; we build the full NanoPlayer setup config from globals + this
  nano?: {
    keys?: string[]; // streamname(s)
    playback?: any;
    style?: any;
  };
  byteplus?: ByteplusConfig;
  // For THEOplayer: provide a direct src/type or full sources array
  theo?: TheoConfig;
  // Optional direct FLV url entries for reference/testing
  flv?: string[];
}

export interface StreamConfig {
  players?: {
    nanoPlayer?: any,
    theoPlayer?: TheoPlayerGlobalConfig,
  };
  streams: StreamEntry[];
}

export class StreamConfigHelper {
  constructor(private readonly configUrl?: string) {}

  async load(): Promise<StreamConfig> {
    const url = this.configUrl
      ? this.configUrl
      : new URL('../assets/stream_config_sample.json', import.meta.url).toString();
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to load stream config: ${res.status}`);
    return res.json();
  }

  getNanoStreams(cfg: StreamConfig): StreamEntry[] {
    return (cfg.streams || []).filter((s) => s.engine === 'nano' && s.nano && s.vid);
  }

  findByVid(cfg: StreamConfig, vid: string): StreamEntry | undefined {
    return (cfg.streams || []).find((s) => s.vid === vid);
  }

  // Merge global defaults (players.nanoPlayer) with a stream's nano config
  buildNanoConfig(cfg: StreamConfig, entry: StreamEntry): any {
    const base = cfg.players?.nanoPlayer ?? {};
    const streamPart = entry.nano ?? {};
    // Build NanoPlayer setup config following official API structure
    const rtmpUrl = (base as any).rtmpUrl;
    const server = (base as any).h5liveServer;
    const streamname = streamPart.keys && streamPart.keys.length ? streamPart.keys[0] : undefined;
    const setup: any = {
      source: {
        entries: [
          {
            h5live: {
              rtmp: rtmpUrl && streamname ? { url: rtmpUrl, streamname } : undefined,
              server,
            },
          },
        ],
      },
    };
    if (streamPart.playback) setup.playback = streamPart.playback;
    if (streamPart.style) setup.style = streamPart.style;
    return setup;
  }

  // Expand a byteplus flv template with provided or default parameters
  expandByteplusFlv(entry: StreamEntry, params?: ByteplusDefaults): string | undefined {
    if (entry.flv && entry.flv.length) return entry.flv[0]; // allow static flv URLs when no template is provided
    const bp = entry.byteplus;
    if (!bp) return undefined;
    const res = params?.resolution ?? bp.defaults?.resolution ?? 1;
    const gs = params?.greenscreen ?? bp.defaults?.greenscreen ?? 0;
    return bp.flvTemplate
      .replace('{resolution}', String(res))
      .replace('{greenscreen}', String(gs));
  }

  getTheoSource(entry: StreamEntry): { src?: string; type?: string; sources?: TheoSource[] } {
    const t = entry.theo;
    if (t?.sources && t.sources.length) return { sources: t.sources };
    // If a single-theo object includes type/src (and possibly extra fields like streamAccountId), preserve it as a full source
    if (t && (t as any).src && (t as any).type) return { sources: [t as unknown as TheoSource] };
    if (entry.vid && /^(https?:)?\/\//.test(entry.vid)) return { src: entry.vid };
    return {};
  }
}
