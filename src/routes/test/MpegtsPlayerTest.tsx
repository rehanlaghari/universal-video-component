import { useEffect, useRef } from "react"
import MpegtsPlayer from "../../lib/players/MpegtsPlayer";

const MpegtsPlayerTest = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<MpegtsPlayer | null>(null);

  useEffect(() => {
    if (containerRef.current && !playerRef.current) {
      const player = new MpegtsPlayer('/', containerRef.current);
      playerRef.current = player;
      player.createPlayer().then(() => {
        player.play();
      })
    }

    return () => {
      if (playerRef.current) {
        playerRef.current.stop();
      }
    }
  }, [])

  return (
    <div ref={containerRef}>

    </div>
  )
}

export default MpegtsPlayerTest;