import { useEffect, useState } from "react";
import loadPlayer from "../../lib/loadPlayer";

const LoadPlayer = () => {
  const [result, setResult] = useState(false);

  useEffect(() => {
    loadPlayer('mpegts', '/').then((value) => {
      console.log(value);
      setResult(true);
    }).catch((err) => {
      console.log(err);
      setResult(false);
    })
  }, []);

  return (
    <div>
      {result ? 'load success' : 'load fail'}
    </div>
  )
}

export default LoadPlayer;