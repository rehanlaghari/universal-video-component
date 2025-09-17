declare namespace BytePlusVePlayer {
  interface PlayerInstance {
    play?: () => Promise<void> | void;
    pause?: () => Promise<void> | void;
    muted?: boolean;
    volume?: number;
    video?: HTMLVideoElement;
  }
}

declare class VePlayer {
  constructor(config: any);
  getPlayerInstance?: () => BytePlusVePlayer.PlayerInstance | undefined;
  switchURL?: (url: string) => Promise<void> | void;
  destroy?: () => Promise<void> | void;
}

declare global {
  interface Window {
    VePlayer?: typeof VePlayer | any;
  }
}

declare module '@byteplus/veplayer' {
  const Player: typeof VePlayer;
  export default Player;
}

export {};

