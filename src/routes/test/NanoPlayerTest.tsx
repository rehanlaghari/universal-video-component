import { useEffect, useRef, useState } from "react"
import NanoStreamPlayer from "../../lib/players/NanoStreamPlayer";
import streamConfigFile from '../../assets/stream_config_sample.json';
import { StreamConfigPayload } from "../../lib/StreamConfigPayload";
import StreamConfigAdapter from "../../lib/StreamConfigAdapter";

const { streams } = streamConfigFile as { streams: StreamConfigPayload };
const streamConfigAdapter = new StreamConfigAdapter(streams);

const NanoPlayerTest = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<NanoStreamPlayer | null>(null);
  const [vid, setVid] = useState('D051');

  useEffect(() => {
    if (containerRef.current && !playerRef.current) {
      playerRef.current = new NanoStreamPlayer('/', containerRef.current);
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
      if (player.getVid() === vid) {
        player.play();
      } else {
        player.setSrc(streamConfigAdapter.getNanoConfig(vid), vid).then(() => {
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

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setVid(e.target.value);
  }

  return (
    <div>
      <input type="text" value={vid} onChange={handleInputChange} style={{ width: '480px' }}></input>
      <div >
        <button onClick={handlePlay}>Play</button>
        <button onClick={handlePause}>Pause</button>
        <button onClick={handleStop}>Stop</button>
        <button onClick={handleDestory}>Destory</button>
      </div>
      <div ref={containerRef} style={{ position: 'relative', width: '480px', height: '270px' }}></div>
    </div>
  )
}

export default NanoPlayerTest;