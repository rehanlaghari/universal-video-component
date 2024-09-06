import { useEffect, useRef, useState } from "react"
import MpegtsPlayer from "../../lib/players/MpegtsPlayer";
import JessibucaPlayer from "../../lib/players/JessibucaPlayer";
import { VideoEventType } from "../../lib/constants";

interface FlvPlayerTestProps {
  playerType: 'mpegts' | 'jessibuca'
}

const FlvPlayerTest = ({ playerType }: FlvPlayerTestProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<MpegtsPlayer | JessibucaPlayer | null>(null);
  const [videoSrc, setVideoSrc] = useState('https://live.wzzbb.top/nlive/M69A4.flv');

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

      const player = playerRef.current;
      if (player) {
        player.on(VideoEventType.Loading, () => {
          console.log(`${playerType} start loading`);
        })

        player.on(VideoEventType.Play, () => {
          console.log(`${playerType} start play`);
        })

        player.on(VideoEventType.PAUSE, () => {
          console.log(`${playerType} is paused`);
        })

        player.on(VideoEventType.Error, (err) => {
          console.log(`${playerType} has error:`, err);
        })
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
      if (player.getSrc() === videoSrc) {
        player.play();
      } else {
        player.setSrc(videoSrc).then(() => {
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

  const handleDestory = () => {
    if (playerRef.current) {
      playerRef.current.destory();
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setVideoSrc(e.target.value);
  }

  return (
    <div>
      <input type="text" value={videoSrc} onChange={handleInputChange} style={{ width: '480px' }}></input>
      <div >
        <button onClick={handlePlay}>Play</button>
        <button onClick={handlePause}>Pause</button>
        <button onClick={handleDestory}>Destory</button>
      </div>
      <div ref={containerRef} style={{ position: 'relative', width: '480px', height: '270px' }}></div>
    </div>
  )
}

export default FlvPlayerTest;