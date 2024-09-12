import { useEffect, useRef, useState } from "react"
import streamConfigFile from '../../assets/stream_config_sample.json';
import { StreamConfigPayload } from "../../lib/StreamConfigPayload";
import StreamConfigAdapter from "../../lib/StreamConfigAdapter";
import { VideoEvents } from "../../lib/constants";
import { useSearchParams } from "react-router-dom";
import UniversalPlayer, { PlayerType } from "../../lib/UniversalPlayer";

const { streams } = streamConfigFile as { streams: StreamConfigPayload };
const streamConfigAdapter = new StreamConfigAdapter(streams);

const ratioOptions: { value: PlayerType, label: string }[] = [
  { value: 'none', label: 'Auto' },
  { value: 'nano', label: 'NanoPlayer' },
  { value: 'mpegts', label: 'Mpegts' },
  { value: 'jessibuca', label: 'JessibucaPro' },
]

const UniversalPlayerTest = function () {

  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<UniversalPlayer | null>(null);
  const [vid, setVid] = useState('D051');

  const [searchParams, setSearchParams] = useSearchParams();
  const autoplayEnabled = searchParams.get('autoplay') === '1';

  const [selectedPlayerType, setSelectedPlayerType] = useState<PlayerType>(searchParams.get('player') as PlayerType ?? ratioOptions[0].value);
  const [selectedLineIndex, setSelectedLineIndex] = useState(0);

  useEffect(() => {
    if (containerRef.current && !playerRef.current) {
      // playerRef.current = new NanoStreamPlayer('/', containerRef.current);
      playerRef.current = new UniversalPlayer('/', containerRef.current, streamConfigAdapter, selectedPlayerType);

      // const playerType = 'nano'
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
        console.log(`${selectedPlayerType} start loading`);
      })

      player.getPlayer().on(VideoEvents.Play, () => {
        console.log(`${selectedPlayerType} start play`);
      })

      player.getPlayer().on(VideoEvents.Pause, () => {
        console.log(`${selectedPlayerType} is paused`);
      })

      player.getPlayer().on(VideoEvents.Error, (err) => {
        console.log(`${selectedPlayerType} has error:`, err);
      })
    }

    return () => {
      if (playerRef.current) {
        playerRef.current.destory();
        playerRef.current = null;
      }
    }
  }, [autoplayEnabled, selectedPlayerType])

  const handlePlay = () => {
    const player = playerRef.current;
    if (player) {
      if (player.getVid() === vid) {
        // player.getPlayer().play();
        player.play();
      } else {
        // player.setSrc(streamConfigAdapter.getNanoConfig(vid), vid).then(() => {
        //   player.play();
        // })
        player.setVid(vid).then(() => {
          // player.getPlayer().play();
          player.play();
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
    setSearchParams({ autoplay: e.target.checked ? '1' : '0', player: selectedPlayerType });
  }

  const handlePlayerRatioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedPlayerType(e.target.value as PlayerType);
    setSearchParams({ autoplay: autoplayEnabled ? '1' : '0', player: e.target.value })
  }

  const handleLineRatioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = Number(e.target.value);
    if (nextValue !== selectedLineIndex) {
      setSelectedLineIndex(nextValue);
      if (playerRef.current) {
        playerRef.current.switchLine(nextValue);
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
        <div style={{ display: 'flex', flexDirection: 'row' }}>
          <div>
            <div>Select player:</div>
            {
              ratioOptions.map(option => (<div key={(option.value)}>
                <input type="radio"
                  value={option.value}
                  checked={selectedPlayerType === option.value}
                  onChange={handlePlayerRatioChange}></input>
                <label>{option.label}</label>
              </div>))
            }
          </div>
          <div style={{ marginLeft: '50px' }}>
            <div>Select line:</div>
            {[0, 1, 2].map(index => (<div key={index}>
              <input type="radio"
                value={index}
                checked={selectedLineIndex === index}
                onChange={handleLineRatioChange}></input>
              <label>{index}</label>
            </div>))}
          </div>
        </div>
      </div>
      <div ref={containerRef} style={{ position: 'relative', width: '480px', height: '270px' }}></div>
    </div>
  )
}

export default UniversalPlayerTest;