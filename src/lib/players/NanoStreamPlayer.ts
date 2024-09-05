import EventEmitter from "@ct/eventemitter3";
import loadPlayer from "../loadPlayer";
import './NanoDisableOverlay.css';

let globalNanoIndex = 0;

class NanoStreamPlayer extends EventEmitter {

  private player: NanoPlayer | undefined;
  private subContainer: HTMLDivElement;

  private src: nano.Config | null = null;
  // private nanoConfig: nano.Config | undefined;

  constructor(
    private publicPath: string,
    private containerElement: HTMLDivElement
  ) {
    super();
    this.subContainer = document.createElement('div');
    globalNanoIndex++;
    this.subContainer.id = `nano-player-${globalNanoIndex}`;
    this.containerElement.appendChild(this.subContainer);
  }

  private async createPlayer() {
    await loadPlayer('NanoPlayer', this.publicPath);
    if (this.player) {
      this.player.destroy();
    }

    this.player = new NanoPlayer(this.subContainer.id);

    await this.player.setup(this.src!);
  }

  public async setSrc(src: nano.Config) {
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

  public async play() {
    if (!this.player) {
      throw new Error('Player not ready yet or destoried')
    }
    try {
      await this.player.play();
    } catch (err) {
      console.log(err);
      // in case user interact with the document first
      this.player.mute();
      await this.player.play();
    }
  }

  public pause() {
    if (this.player) {
      this.player.pause();
    }
  }

  public stop() {
    if (this.player) {
      // this.player.;
    }
  }

  public destory() {
    if (this.player) {
      this.player.destroy();
      this.player = undefined;
    }
    this.subContainer.remove();
  }
}

export default NanoStreamPlayer;

const nanoConfig: nano.Config = {
  source: {
    options: { // could be override in stream config
      adaption: {
        rule: "none"
      }
    },
    entries: [ // get common nano config from stream config
      {
        index: 0,
        h5live: {
          rtmp: {
            url: "rtmp://bintu-play.nanocosmos.de:1935/play",
            streamname: "93qkn-HF9JP" // get stream name under vid items
          },
          server: {
            websocket: "wss://h5live.nanocosmos.de:443/h5live/stream",
            hls: "https://h5live.nanocosmos.de:443/h5live/http/playlist.m3u8",
            progressive: "https://h5live.nanocosmos.de:443/h5live/http/stream.mp4"
          }
        }
      },
      {
        index: 1,
        h5live: {
          rtmp: {
            url: "rtmp://bintu-play.nanocosmos.de:1935/play",
            streamname: "93qkn-kkLBE"
          },
          server: {
            websocket: "wss://h5live.nanocosmos.de:443/h5live/stream",
            hls: "https://h5live.nanocosmos.de:443/h5live/http/playlist.m3u8",
            progressive: "https://h5live.nanocosmos.de:443/h5live/http/stream.mp4"
          }
        }
      },
      {
        index: 2,
        h5live: {
          rtmp: {
            url: "rtmp://bintu-play.nanocosmos.de:1935/play",
            streamname: "93qkn-6JUOc"
          },
          server: {
            websocket: "wss://h5live.nanocosmos.de:443/h5live/stream",
            hls: "https://h5live.nanocosmos.de:443/h5live/http/playlist.m3u8",
            progressive: "https://h5live.nanocosmos.de:443/h5live/http/stream.mp4"
          }
        }
      },
    ]
  },
  playback: { // hard code configs
    autoplay: true,
    automute: true,
    muted: false
  },
  style: {
    controls: false,
  },
  // events: videoEvents,
  metrics: {
    accountId: "tainmalta93qkn", // replace with your metrics account id
    accountKey: "tai4BjfXnK2saQBz", // replace with your metrics account key
    statsInterval: 10, // statistics interval in seconds
  },
}