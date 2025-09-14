import EventEmitter from "@ct/eventemitter3";
import { IVideoPlayer } from "../interface";
import SpeedAccumulator from "../utils/SpeedAccumulator";
import { SpeedStats } from "../interface";
import { VideoEvents } from "../constants";

abstract class BasePlayer extends EventEmitter implements IVideoPlayer {
  protected presetMuted = false;
  protected presetVolume = 1;
  protected speedAccumulator: SpeedAccumulator;

  constructor() {
    super();
    this.speedAccumulator = new SpeedAccumulator(10, (stats: SpeedStats) => {
      this.emit(VideoEvents.SignalStrengthUpdate, stats);
    });
  }

  // subclasses must implement core lifecycle
  abstract play(): Promise<void>;
  abstract pause(): void;
  abstract destory(): void;
  abstract getPlayer(): any;

  // preferred alias
  destroy(): void {
    this.destory();
  }

  // default audio helpers for subclasses to use/override
  getMuted(): boolean {
    return this.presetMuted;
  }
  setMuted(value: boolean): void {
    this.presetMuted = value;
  }
  getVolume(): number {
    return this.presetVolume;
  }
  setVolume(value: number): void {
    this.presetVolume = value;
  }

  // common helper used by some pages
  public getSignalStrength() {
    return this.speedAccumulator.getSignalStrength();
  }
}

export default BasePlayer;
