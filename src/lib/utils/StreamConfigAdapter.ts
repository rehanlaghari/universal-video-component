import { StreamConfigPayload } from "./StreamConfigPayloadInterface";

class StreamConfigAdapter {

  private useNano: boolean;

  constructor(
    private streamConfig: StreamConfigPayload
  ) {
    const { useNano } = this.streamConfig;
    this.useNano = useNano;
  }

  private getLinesForVid(vid: string) {
    const { stream } = this.streamConfig;
    const [streamForVid] = stream.filter((item) => item.vid === vid);
    if (!streamForVid || !streamForVid.line || streamForVid.line.length === 0) {
      throw new Error(`Stream config for ${vid} not found!`);
    }
    return streamForVid.line;
  }

  public getUseNano() {
    return this.useNano;
  }

  // resolution is a type number, range 1~4
  public getFlvEntries(vid: string, resolution: number = 4) {
    return this.getLinesForVid(vid).map((value) => {
      let { flash } = value;
      if (/^\/\//.test(flash)) {
        flash = `${location.protocol}${flash}`;
      }
      return flash.replace(/\{resolution\}/, `${resolution}`)
    });
  }

  // resolution is a type number, range 1~4
  public getTsEntries(vid: string, resolution: number = 4) {
    return this.getLinesForVid(vid).map((value) => {
      let { icon } = value;
      if (/^\/\//.test(icon)) {
        icon = `${location.protocol}${icon}`;
      }
      return icon.replace(/\{resolution\}/, `${resolution}`);
    });
  }

  // used to init player
  public getNanoConfig(vid: string): nano.Config {
    const { nanoPlayer } = this.streamConfig;

    return {
      source: {
        options: nanoPlayer.options,
        entries: this.getNanoEntries(vid)
      },
      playback: { // hard code configs
        autoplay: true,
        automute: true,
        muted: false
      },
      style: {
        controls: false,
        width: '100%',
        height: '100%'
      },
      // events: videoEvents,
      metrics: {
        accountId: "tainmalta93qkn", // replace with your metrics account id
        accountKey: "tai4BjfXnK2saQBz", // replace with your metrics account key
        statsInterval: 10, // statistics interval in seconds
      },
    }
  }

  // used to switch source
  public getNanoEntries(vid: string) {
    const { nanoPlayer } = this.streamConfig;
    const nanoKeys = this.getLinesForVid(vid)[0].nano;

    const entries: nano.Entry[] = nanoKeys.map((nano, index) => {
      return {
        index,
        h5live: {
          rtmp: {
            url: nanoPlayer.rtmpUrl,
            streamname: nano.key,
          },
          server: nanoPlayer.h5liveServer,
        },
      };
    });
    return entries;
  }
}

export default StreamConfigAdapter;