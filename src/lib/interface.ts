import EventEmitter from "@ct/eventemitter3";

export interface IVideoPlayer extends EventEmitter {
  play(): Promise<void>;
  pause(): void;
  destory(): void;
  destroy(): void; // new preferred alias

  getMuted(): boolean;
  setMuted(value: boolean): void;
  getVolume(): number; // value 0 ~ 1
  setVolume(value: number): void;
  getPlayer(): any;
}

export type PlayerType = "nano" | "byteplus" | "none";

export type SpeedStats = {
  signalStrength: number,
  avgSpeed: number,
}

export type AudioContextState = {
  state: "running" | "suspended";
  isRunning: boolean;
}
