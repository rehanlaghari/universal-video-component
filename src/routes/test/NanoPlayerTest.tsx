import { useEffect, useRef, useState } from "react"
import NanoStreamPlayer from "../../lib/players/NanoStreamPlayer";
import streamConfigFile from '../../assets/stream_config_sample.json';
import { StreamConfigPayload } from "../../lib/utils/StreamConfigPayloadInterface";
import StreamConfigAdapter from "../../lib/utils/StreamConfigAdapter";
import { VideoEvents } from "../../lib/constants";
import { useSearchParams } from "react-router-dom";

const { streams } = streamConfigFile as { streams: StreamConfigPayload };
const streamConfigAdapter = new StreamConfigAdapter(streams);

const NanoPlayerTest = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<NanoStreamPlayer | null>(null);
  const [vid, setVid] = useState('D051');

  const [searchParams, setSearchParams] = useSearchParams();
  const autoplayEnabled = searchParams.get('autoplay') === '1';

  const [selectedStreamIndex, setSelectedStreamIndex] = useState(0);

  useEffect(() => {
    if (containerRef.current && !playerRef.current) {
      playerRef.current = new NanoStreamPlayer('/', containerRef.current);

      const playerType = 'nano'
      const player = playerRef.current;

      if (autoplayEnabled) {
        player.setSrc(streamConfigAdapter.getNanoConfig(vid), vid).then(() => {
          player.play();
        }).catch((err) => {
          // expected error in development because of React strict mode
          console.log(err);
        })
      }

      player.on(VideoEvents.Loading, () => {
        console.log(`${playerType} start loading`);
      })

      player.on(VideoEvents.Play, () => {
        console.log(`${playerType} start play`);
      })

      player.on(VideoEvents.Pause, () => {
        console.log(`${playerType} is paused`);
      })

      player.on(VideoEvents.Error, (err) => {
        console.log(`${playerType} has error:`, err);
      })
    }

    return () => {
      if (playerRef.current) {
        playerRef.current.destory();
        playerRef.current = null;
      }
    }
  }, [autoplayEnabled])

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

  const handleDestory = () => {
    if (playerRef.current) {
      playerRef.current.destory();
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setVid(e.target.value);
  }

  const handleCheckBoxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchParams({ autoplay: e.target.checked ? '1' : '0' });
  }

  const handleRatioBtnChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = Number(e.target.value);
    if (nextValue !== selectedStreamIndex) {
      setSelectedStreamIndex(nextValue);
      if (playerRef.current) {
        playerRef.current.switchStream(nextValue);
      }
    }
  }

  return (
    <div>
      <input type="text" value={vid} onChange={handleInputChange} style={{ width: '480px' }}></input>
      <div >
        <button onClick={handlePlay}>Play</button>
        <button onClick={handlePause}>Pause</button>
        <button onClick={handleDestory}>Destory</button>
        <span>
          <label>
            <input
              type="checkbox"
              checked={autoplayEnabled}
              onChange={handleCheckBoxChange}
            />
            Autoplay
          </label>
        </span>
        <div>
          <div>Select stream:</div>
          {[0, 1, 2].map(index => (<div key={index}>
            <input type="radio"
              value={index}
              checked={selectedStreamIndex === index}
              onChange={handleRatioBtnChange}></input>
            <label>{index}</label>
          </div>))}
        </div>
      </div>
      <div ref={containerRef} style={{ position: 'relative', width: '480px', height: '270px' }}></div>
    </div>
  )
}

export default NanoPlayerTest;