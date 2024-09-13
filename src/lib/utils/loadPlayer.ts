
const playerCache = new Map<string, Promise<any>>();

const loadPlayer = (playerName: string, publicPath: string) => {
  let playerPromise = playerCache.get(playerName);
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
        script.src = `${publicPath}js/${playerName}.min.js`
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