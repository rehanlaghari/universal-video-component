import { useEffect, useRef, useState } from "react"
import streamConfigFile from '../../assets/stream_config_sample.json';
import { StreamConfigPayload } from "../../lib/utils/StreamConfigPayloadInterface";
import StreamConfigAdapter from "../../lib/utils/StreamConfigAdapter";
import { VideoEvents } from "../../lib/constants";
import { useSearchParams } from "react-router-dom";
import UniversalPlayer, { PlayerType } from "../../lib/UniversalPlayer";
import { SpeedStats } from "../../lib/interface";

const { streams } = streamConfigFile as { streams: StreamConfigPayload };
const streamConfigAdapter = new StreamConfigAdapter(streams);

const ratioOptions = [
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
  const videoMuted = searchParams.get('muted') === '1';
  const selectedPlayerType = (searchParams.get('player') ?? ratioOptions[0].value) as PlayerType;

  const [selectedLineIndex, setSelectedLineIndex] = useState(0);
  const [videoVolume, setVideoVolume] = useState(1);

  const [speedStats, setSpeedStats] = useState<SpeedStats>({ signalStrength: 0, avgSpeed: 0 });

  useEffect(() => {
    if (containerRef.current && !playerRef.current) {
      // playerRef.current = new NanoStreamPlayer('/', containerRef.current);
      playerRef.current = new UniversalPlayer('/', containerRef.current, streamConfigAdapter, selectedPlayerType);

      // const playerType = 'nano'
      const player = playerRef.current;
      player.setMuted(videoMuted);
      player.setVolume(videoVolume);

      if (autoplayEnabled) {
        // player.setSrc(streamConfigAdapter.getNanoConfig(vid), vid).then(() => {
        player.setVid(vid).then(() => {
          player.play();
        }).catch((err) => {
          // expected error in development because of React strict mode
          console.log(err);
        })
      }

      player.emitter().on(VideoEvents.SwitchLine, (index: number) => {
        setSelectedLineIndex(index); // update ratio button when auto switch line
      })

      player.emitter().on(VideoEvents.Loading, () => {
        console.log(`${selectedPlayerType} start loading`);
      })

      player.emitter().on(VideoEvents.Play, () => {
        console.log(`${selectedPlayerType} start play`);
      })

      player.emitter().on(VideoEvents.Pause, () => {
        console.log(`${selectedPlayerType} is paused`);
      })

      player.emitter().on(VideoEvents.Error, (err) => {
        console.log(`${selectedPlayerType} has error:`, err);
      })

      player.emitter().on(VideoEvents.MutedChange, (muted: boolean) => {
        setSearchParams(Object.assign(defaultSearchParames, { muted: muted ? '1' : '0' }));
      })

      player.emitter().on(VideoEvents.VolumeChange, (volume: number) => {
        setVideoVolume(volume);
      })

      player.emitter().on(VideoEvents.SignalStrengthUpdate, (stats: SpeedStats) => {
        setSpeedStats(stats);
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
        player.play();
      } else {
        player.setVid(vid).then(() => {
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

  const defaultSearchParames = {
    autoplay: autoplayEnabled ? '1' : '0',
    player: selectedPlayerType,
    muted: videoMuted ? '1' : '0',
  }

  /**
   * check boxs
   */

  const handleAutoplayChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // setSearchParams({ autoplay: e.target.checked ? '1' : '0', player: selectedPlayerType });
    setSearchParams(Object.assign(defaultSearchParames, { autoplay: e.target.checked ? '1' : '0' }));
  }

  const handleVideoMutedChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // setSearchParams(Object.assign(defaultSearchParames, { muted: e.target.checked ? '1' : '0' }));
    if (playerRef.current) {
      playerRef.current.setMuted(e.target.checked);
    }
  }

  /**
   * volume slider
   */
  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (playerRef.current) {
      playerRef.current.setVolume(Number(e.target.value));
    }
  }

  /**
   * ratio buttons
   */

  const handlePlayerRatioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchParams(Object.assign(defaultSearchParames, { player: e.target.value }))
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
          <input
            type="checkbox"
            checked={autoplayEnabled}
            onChange={handleAutoplayChange}
          />
          <label>
            Autoplay
          </label>
        </span>
        <span>
          <input
            type="checkbox"
            checked={videoMuted}
            onChange={handleVideoMutedChange}
          />
          <label>
            Muted
          </label>
        </span>
        <div>Signal strength: {speedStats.signalStrength}, bitrate: {speedStats.avgSpeed} KB/s</div>
        <div style={{ display: 'flex', justifyItems: 'center', marginTop: '10px' }}>
          <label>Volume: </label>
          <input type="range"
            min={0}
            max={1}
            step={0.01}
            value={videoVolume}
            onChange={handleVolumeChange}></input>
        </div>
        <div style={{ display: 'flex', flexDirection: 'row', marginTop: '10px' }}>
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