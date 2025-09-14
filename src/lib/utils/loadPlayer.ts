
import { PUBLIC_JS_DIR } from "../constants";
const playerCache = new Map<string, Promise<any>>();

const loadPlayer = (playerName: string, publicPath: string) => {
  const cacheKey = `${playerName}|${publicPath}`; // include path to avoid cross-path pollution
  let playerPromise = playerCache.get(cacheKey);
  if (playerPromise) {
    console.log(`load ${playerName} from cache`);
    return playerPromise;
  } else {
    playerPromise = new Promise((resolve, reject) => {
      const player = (window as any)[playerName];
      if (player) {
        console.log(`${playerName} already exist`);
        resolve(player);
      } else {
        console.log(`load ${playerName} by script tag`);
        const script = document.createElement('script');
        const normalizedPath = publicPath.endsWith('/') ? publicPath : `${publicPath}/`;
        // Inject local CSS for VePlayer if not present
        if (playerName === 'VePlayer') {
          const cssHref = `${normalizedPath}${PUBLIC_JS_DIR}/VePlayer.min.css`;
          const existing = document.querySelector(`link[rel="stylesheet"][href="${cssHref}"]`);
          if (!existing) {
            const cssLink = document.createElement('link');
            cssLink.rel = 'stylesheet';
            cssLink.href = cssHref;
            document.head.appendChild(cssLink);
          }
        }
        script.src = `${normalizedPath}${PUBLIC_JS_DIR}/${playerName}.min.js`;
        script.onload = () => {
          resolve((window as any)[playerName]);
        };
        script.onerror = () => {
          reject(new Error(`Failed to load ${playerName}`));
        }
        document.head.appendChild(script);
      }
    })
    playerCache.set(cacheKey, playerPromise);
    return playerPromise;
  }
}

export default loadPlayer;
