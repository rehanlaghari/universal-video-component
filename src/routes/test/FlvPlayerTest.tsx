import { useEffect, useRef } from "react"
import MpegtsPlayer from "../../lib/players/MpegtsPlayer";
import JessibucaPlayer from "../../lib/players/JessibucaPlayer";

interface FlvPlayerTestProps {
  playerType: 'mpegts' | 'jessibuca'
}

const FlvPlayerTest = ({ playerType }: FlvPlayerTestProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<MpegtsPlayer | JessibucaPlayer | null>(null);

  useEffect(() => {
    if (containerRef.current && !playerRef.current) {
      switch (playerType) {
        case 'mpegts':
          playerRef.current = new MpegtsPlayer('/', containerRef.current);
          break;
        case 'jessibuca':
          playerRef.current = new JessibucaPlayer('/', containerRef.current);
          break;
      }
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
      <div ref={containerRef} style={{ position: 'relative', width: '480px', height: '270px' }}></div>
    </div>
  )
}

export default FlvPlayerTest;