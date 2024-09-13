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

export default nanoConfig;