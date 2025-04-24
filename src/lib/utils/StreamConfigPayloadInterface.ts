interface Nano {
  key: string;
}
interface Line {
  flash: string;
  icon?: string;
  nano?: Nano[];
  ws?: string;
}
interface BetTableStyles {
  color: string;
  alpha: number;
  percentage: number;
}
interface StreamObject {
  vid: string;
  line: Line[];
  delay?: number;
  delayGameStart?: number;
  styles?: string[];
  betTableStyles?: BetTableStyles[];
}
interface Stream extends StreamObject {
  /**
   * Allow to override stream config by PID
   * This configuration file is currently singleton. However, if we were to create one for each PID, it could become harder to manage.
   */
  overrides?: {
    [pid: string]: Partial<Omit<StreamObject, "vid">>;
  };
}

export interface StreamConfigPayload {
  useNano: boolean;
  nanoPlayer: {
    rtmpUrl: string;
    h5liveServer: {
      websocket: string;
      hls: string;
      progressive: string;
    };
    options: {
      adaption: {
        rule: string;
      };
    };
  };
  stream: Stream[];
  delay: {
    averageDelay: number;
    retryDelay: number;
    timeout_1: number;
    timeout_2: number;
  };
  betTableStyles?: {
    [gametype: string]: BetTableStyles[];
  };
  defaultStyles?: {
    [gametype: string]: string[];
  };
}