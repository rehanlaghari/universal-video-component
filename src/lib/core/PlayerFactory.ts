import { PlayerType } from "../interface";
import StreamConfigAdapter from "../utils/StreamConfigAdapter";
import { detectBrowser, isMobile } from "../utils/browser";
import NanoStreamPlayer from "../players/NanoStreamPlayer";
import ByteplusPlayer from "../players/ByteplusPlayer";

/**
 * Centralized engine selection.
 * Returns a ready player instance created with appropriate constructor args.
 */
export function createPlayer(
  publicPath: string,
  containerElement: HTMLDivElement,
  streamConfigAdapter: StreamConfigAdapter,
  forcePlayer: PlayerType = 'none',
) {
  const browserInfo = detectBrowser();

  // Forced override first
  switch (forcePlayer) {
    case 'nano':
      return new NanoStreamPlayer(publicPath, containerElement);
    case 'byteplus': {
      const isCanvas = false;
      return new ByteplusPlayer(publicPath, containerElement, isCanvas);
    }
    default:
      break;
  }

  // Auto selection rules
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  if (isMobile() && !isIOS) {
    const name = browserInfo?.name?.toUpperCase?.() || '';
    // UC / QQ / MiUI browsers → Byteplus
    if (name === 'UC BROWSER' || name === 'QQ BROWSER' || name === 'MUI BROWSER' || name === 'MUI PHONE') {
      const isCanvas = name === 'UC BROWSER';
      return new ByteplusPlayer(publicPath, containerElement, isCanvas);
    }
  }

  // Fallback to config preference then default Byteplus
  if (streamConfigAdapter.getUseNano()) {
    return new NanoStreamPlayer(publicPath, containerElement);
  }
  return new ByteplusPlayer(publicPath, containerElement, false);
}

export default createPlayer;

