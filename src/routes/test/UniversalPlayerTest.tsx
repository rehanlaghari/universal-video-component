import { useEffect, useRef, useState } from "react"
import streamConfigFile from '../../assets/stream_config_sample.json';
import { StreamConfigPayload } from "../../lib/StreamConfigPayload";
import StreamConfigAdapter from "../../lib/StreamConfigAdapter";
import { VideoEvents } from "../../lib/constants";
import { useSearchParams } from "react-router-dom";
import UniversalPlayer from "../../lib/UniversalPlayer";

const { streams } = streamConfigFile as { streams: StreamConfigPayload };
const streamConfigAdapter = new StreamConfigAdapter(streams);

const UniversalPlayerTest = function () {

  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<UniversalPlayer | null>(null);
  const [vid, setVid] = useState('D051');

  const [searchParams, setSearchParams] = useSearchParams();
  const autoplayEnabled = searchParams.get('autoplay') === '1';

  useEffect(() => {
    if (containerRef.current && !playerRef.current) {
      // playerRef.current = new NanoStreamPlayer('/', containerRef.current);
      playerRef.current = new UniversalPlayer('/', containerRef.current, streamConfigAdapter);

      const playerType = 'nano'
      const player = playerRef.current;

      if (autoplayEnabled) {
        // player.setSrc(streamConfigAdapter.getNanoConfig(vid), vid).then(() => {
        player.setVid(vid).then(() => {
          player.getPlayer().play();
        }).catch((err) => {
          // expected error in development because of React strict mode
          console.log(err);
        })
      }

      player.getPlayer().on(VideoEvents.Loading, () => {
        console.log(`${playerType} start loading`);
      })

      player.getPlayer().on(VideoEvents.Play, () => {
        console.log(`${playerType} start play`);
      })

      player.getPlayer().on(VideoEvents.Pause, () => {
        console.log(`${playerType} is paused`);
      })

      player.getPlayer().on(VideoEvents.Error, (err) => {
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
        player.getPlayer().play();
      } else {
        // player.setSrc(streamConfigAdapter.getNanoConfig(vid), vid).then(() => {
        //   player.play();
        // })
        player.setVid(vid).then(() => {
          player.getPlayer().play();
        })
      }
    }
  }

  const handlePause = () => {
    if (playerRef.current) {
      playerRef.current.getPlayer().pause();
    }
  }

  const handleDestory = () => {
    if (playerRef.current) {
      playerRef.current.getPlayer().destory();
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setVid(e.target.value);
  }

  const handleCheckBoxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchParams({ autoplay: e.target.checked ? '1' : '0' });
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
      </div>
      <div ref={containerRef} style={{ position: 'relative', width: '480px', height: '270px' }}></div>
    </div>
  )
}

export default UniversalPlayerTest;