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
}