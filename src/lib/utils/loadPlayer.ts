
import { detectBrowser, isMobile } from "./StreamConfigAdapter";
const playerCache = new Map<string, Promise<any>>();

const loadPlayer = (playerName: string, publicPath: string) => {
  let playerPromise = playerCache.get(playerName);
  let browserInfo = detectBrowser();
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
        /*if (playerName == 'jsmpeg') {
          script.src = "https://cdn.jsdelivr.net/npm/@cycjimmy/jsmpeg-player@6/dist/jsmpeg-player.umd.min.js";
        } else {
          script.src = `${publicPath}js/${playerName}.min.js`
        }*/
        if (playerName == 'VePlayer' && isMobile() && !(/iPad|iPhone|iPod/.test(navigator.userAgent)) && (browserInfo?.name?.toUpperCase() == 'CHROME' || browserInfo?.name?.toUpperCase() == 'UC BROWSER' || browserInfo?.name?.toUpperCase() == 'QQ BROWSER')) {
          const cssLink = document.createElement('link');
          cssLink.rel = 'stylesheet';
          cssLink.href = `https://sf-unpkg.bytepluscdn.com/obj/byteplusfe-sg/sdk/@byteplus/veplayer/2.7.0/umd/veplayer.production.css`;
          cssLink.onload = () => {
            console.log('VePlayer CSS loaded');
          };
          cssLink.onerror = () => {
            console.warn('Failed to load VePlayer CSS');
          };
          document.head.appendChild(cssLink);
        } 
        if (playerName == 'VePlayer') {
          script.src = `https://sf-unpkg.bytepluscdn.com/obj/byteplusfe-sg/sdk/@byteplus/veplayer/2.7.0/umd/veplayer.production.js`;
        } else {
          script.src = `${publicPath}js/${playerName}.min.js`
        }
        script.onload = () => {
          resolve((window as any)[playerName]);
        };
        script.onerror = () => {
          reject(new Error(`Failed to load ${playerName}`));
        }
        document.head.appendChild(script);
      }
    })
    playerCache.set(playerName, playerPromise);
    return playerPromise;
  }
}

export default loadPlayer;