import { StreamConfigPayload } from "./StreamConfigPayloadInterface";
import { CHINESE_BROWSER } from "../constants";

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
      let { ws } = value;
      if (ws && /^\/\//.test(ws)) {
        ws = `${location.protocol}${ws}`;
      }
      return ws?.replace(/\{resolution\}/, `${resolution}`) ;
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
    const nanoKeys = this.getLinesForVid(vid)[0]?.nano;

    const entries: nano.Entry[] = nanoKeys ? nanoKeys.map((nano, index) => {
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
    }) : [];
    return entries;
  }
}

export const isFlvBlackListBrowser = () => {
  var userAgent = navigator.userAgent;
  var blackList = [CHINESE_BROWSER.BROWSER_BAIDU, CHINESE_BROWSER.BROWSER_UC, CHINESE_BROWSER.BROWSER_QQ, CHINESE_BROWSER.BROWSER_BAIDU_PC, CHINESE_BROWSER.BROWSER_SOUGOU];
  for(var i=0; i< blackList.length; i++){
      if(userAgent.indexOf(blackList[i]) >= 0){
          return true;
      }
  }
  return false;
}

type BrowserInfo = {
  name: string;
  version: string;
};

// Detect which browser is used and the version of the browser family
export const detectBrowser = (): BrowserInfo => {
  const userAgent = navigator.userAgent;

  const browserRegexes: { name: string; regex: RegExp }[] = [
    { name: 'UC Browser', regex: /UCBrowser\/([\d.]+)/ },
    { name: 'QQ Browser', regex: /QQBrowser\/([\d.]+)/ },
    { name: 'MUI Browser', regex: /MiuiBrowser\/([\d.]+)/ },
    { name: 'MUI Phone', regex: /Mi\/([\d.]+)/ },
    { name: 'Baidu Mobile', regex: /baidubrowser\/([\d.]+)/ },
    { name: 'Baidu PC', regex: /BIDUBrowser\/([\d.]+)/ },
    { name: 'Chrome', regex: /Chrome\/([\d.]+)/ },
  ];

  for (const browser of browserRegexes) {
    const match = userAgent.match(browser.regex);
    if (match) {
      return {
        name: browser.name,
        version: match[1],
      };
    }
  }

  return {
    name: 'Unknown',
    version: 'Unknown',
  };
}


// Compare the browser version e.g. 
//-1: v1 < v2
//0: v1 == v2
//1: v1 > v2
export const compareVersions = (v1: string, v2: string): number => {
  const a = v1.split('.').map(Number);
  const b = v2.split('.').map(Number);
  const len = Math.max(a.length, b.length);

  for (let i = 0; i < len; i++) {
    const num1 = a[i] || 0;
    const num2 = b[i] || 0;
    if (num1 > num2) return 1;
    if (num1 < num2) return -1;
  }

  return 0;
}

export const isMobile = () => {
  const regex = /Mobi|Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i;
  return regex.test(navigator.userAgent);
}


export default StreamConfigAdapter;