import { useEffect, useRef } from "react"
import MpegtsPlayer from "../../lib/players/MpegtsPlayer";

const MpegtsPlayerTest = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<MpegtsPlayer | null>(null);

  useEffect(() => {
    if (containerRef.current && !playerRef.current) {
      playerRef.current = new MpegtsPlayer('/', containerRef.current);
    }

    return () => {
      if (playerRef.current) {
        playerRef.current.destory();
        playerRef.current = null;
      }
    }
  }, [])

  const handlePlay = () => {
    const player = playerRef.current;
    if (player) {
      if (player.getSrc()) {
        player.play();
      } else {
        player.setSrc('https://live.wzzbb.top/nlive/M69A4.flv').then(() => {
          player.play();
        })
      }
    }
  }

  const handlePause = () => {
    if (playerRef.current) {
      playerRef.current.pause();
    }
  }

  const handleStop = () => {
    if (playerRef.current) {
      playerRef.current.stop();
    }
  }

  const handleDestory = () => {
    if (playerRef.current) {
      playerRef.current.destory();
    }
  }

  return (
    <div>
      <div>
        <button onClick={handlePlay}>Play</button>
        <button onClick={handlePause}>Pause</button>
        <button onClick={handleStop}>Stop</button>
        <button onClick={handleDestory}>Destory</button>
      </div>
      <div ref={containerRef}></div>
    </div>
  )
}

export default MpegtsPlayerTest;