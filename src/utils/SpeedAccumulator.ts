import { SpeedStats } from "../interfaces";

// calculate average speed in KB/s to estimate signal strength
class SpeedAccumulator {
  private speedRecords: number[] = [];
  private signalStrength: number = 3; // 0 ~ 3

  constructor(
    private sampleSize: number,
    private callback: (stats: SpeedStats) => void
  ) {

  }

  public getSignalStrength() {
    return this.signalStrength;
  }

  public push(speed: number) {
    this.speedRecords.push(speed);
    if (this.speedRecords.length === this.sampleSize) { // calculate every 6 secs
      const sum = this.speedRecords.reduce((acc, num) => acc + num, 0);
      const avgSpeed = sum / this.speedRecords.length;
      // console.log('speed:', averageSpeed);
      this.speedRecords = [];

      this.signalStrength = Math.min(Math.floor(avgSpeed / 70), 3); // assume full speed more than 210 KB/s
      // console.log('Signal strengh:', this.signalStrength);
      this.callback({
        signalStrength: this.signalStrength,
        avgSpeed: Math.round(avgSpeed)
      });
    }
  }
}

export default SpeedAccumulator;
