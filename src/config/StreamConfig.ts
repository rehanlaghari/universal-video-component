export type Engine = 'nano' | 'byteplus';

export type ByteplusDefaults = {
  resolution?: number; // 0 | 1
  greenscreen?: number; // 0..99
};

export interface ByteplusConfig {
  flvTemplate: string; // e.g. https://live.example.com/live/VID-{resolution}-{greenscreen}.flv
  defaults?: ByteplusDefaults;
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
  // Optional direct FLV url entries for reference/testing
  flv?: string[];
}

export interface StreamConfig {
  players?: { nanoPlayer?: any };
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
}
