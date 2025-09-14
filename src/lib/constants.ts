export enum VideoEvents {
  Loading = 'LOADING',
  Play = 'PLAY',
  Pause = 'PAUSE',
  Error = 'ERROR',

  MutedChange = 'MUTED_CHANGE',
  VolumeChange = 'VOLUME_CHANGE',

  SignalStrengthUpdate = 'SIGNAL_STRENGTH_UPDATE',

  // only in UniversalPlayer
  SwitchLine = 'SWITCH_LINE',
  AudioResume = 'AUDIO_RESUME',
  UC_BROWSER_PLAY = 'UC_BROWSER_PLAY',
}

// Timing constants
export const AUTO_SWITCH_INTERVAL_MS = 5000;
export const AUDIO_CHECK_INTERVAL_MS = 3000;

export const INTERNATIONAL_BROWSER = {
  BROWSER_SAFARI: "Safari",
  BROWSER_CHROME: "Chrome",
  BROWSER_FIREFOX: "Firefox",
  BROWSER_EDGE: "Edge",
  BROWSER_IE: "IE"
};

export const CHINESE_BROWSER = {
  BROWSER_360: "360se",
  BROWSER_SOUGOU: "SE 2.X MetaSr 1.0",
  BROWSER_BAIDU: "baidubrowser",
  BROWSER_BAIDU_PC: "BIDUBrowser",
  BROWSER_UC: "UCBrowser",
  BROWSER_QQ: "QQBrowser",
  BROWSER_HUAWEI: "HUAWEICOL",
  BROWSER_LIEBAO: "LBBROWSER",
  BROWSER_OPPO: "OppoBrowser",
  BROWSER_HEYTAP: "HeyTapBrowser"
};

// External/CDN definitions
export const PUBLIC_JS_DIR = 'js';
