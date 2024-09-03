
const loadPlayer = (playerName: string, publicPath: string) => {
  return new Promise((resolve, reject) => {
    const player = (window as any)[playerName];
    if (player) {
      resolve(player);
    } else {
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
}

export default loadPlayer;