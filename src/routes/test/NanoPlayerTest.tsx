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
  // const [videoSrc, setVideoSrc] = useState('https://live.wzzbb.top/nlive/M69A4.flv');

  useEffect(() => {
    // console.log(streams);
    if (containerRef.current && !playerRef.current) {
      playerRef.current = new NanoStreamPlayer('/', containerRef.current);
      // switch (playerType) {
      //   case 'mpegts':
      //     playerRef.current = new MpegtsPlayer('/', containerRef.current);
      //     break;
      //   case 'jessibuca':
      //     playerRef.current = new JessibucaPlayer('/', containerRef.current);
      //     break;
      // }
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
        player.setSrc(streamConfigAdapter.getNanoConfig('D001')).then(() => {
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

  // const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  //   setVideoSrc(e.target.value);
  // }

  return (
    <div>
      {/* <input type="text" value={videoSrc} onChange={handleInputChange} style={{ width: '480px' }}></input> */}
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