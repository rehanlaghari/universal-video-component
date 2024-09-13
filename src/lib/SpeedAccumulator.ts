// calculate average speed in KB/s to estimate signal strength
class SpeedAccumulator {
  private speedRecords: number[] = [];
  private signalStrength: number = 4; // 0 ~ 4

  constructor(
    private sampleSize: number,
    private callback: (signalStrength: number) => void
  ) {

  }

  public push(speed: number) {
    this.speedRecords.push(speed);
    if (this.speedRecords.length === this.sampleSize) { // calculate every 6 secs
      const sum = this.speedRecords.reduce((acc, num) => acc + num, 0);
      const averageSpeed = sum / this.speedRecords.length;
      // console.log('speed:', averageSpeed);
      this.speedRecords = [];

      this.signalStrength = Math.min(Math.floor(averageSpeed / 80), 4); // assume full speed more than 320 KB/s
      console.log('Signal strengh:', this.signalStrength);
      this.callback(this.signalStrength);
    }
  }
}

export default SpeedAccumulator;