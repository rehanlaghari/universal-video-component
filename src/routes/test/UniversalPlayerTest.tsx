import { useEffect, useRef, useState } from "react";
import streamConfigFile from '../../assets/stream_config_sample.json';
import { StreamConfigPayload } from "../../lib/utils/StreamConfigPayloadInterface";
import StreamConfigAdapter from "../../lib/utils/StreamConfigAdapter";
import { VideoEvents } from "../../lib/constants";
import { useSearchParams } from "react-router-dom";
import UniversalPlayer from "../../lib/UniversalPlayer";
import { PlayerType, SpeedStats } from "../../lib/interface";
import "./Material.css";

const { streams } = streamConfigFile as { streams: StreamConfigPayload };
const streamConfigAdapter = new StreamConfigAdapter(streams);

const ratioOptions = [
  { value: 'none', label: 'Auto' },
  { value: 'nano', label: 'NanoPlayer' },
  { value: 'byteplus', label: 'BytePlus' },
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
      <div className="md-appbar">UniversalPlayer Test</div>
      <div className="md-container">
        <div className="md-card" style={{ marginBottom: 16 }}>
          <div className="md-title">Controls</div>
          <div className="md-actions" style={{ marginBottom: 12 }}>
            <button className="md-button" onClick={handlePlay}>Play</button>
            <button className="md-button tonal" onClick={handlePause}>Pause</button>
            <button className="md-button tonal" onClick={handleDestory}>Destroy</button>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
            <label>VID</label>
            <input type="text" value={vid} onChange={handleInputChange} style={{ width: 300 }} />
            <label style={{ marginLeft: 16 }}>
              <input type="checkbox" checked={autoplayEnabled} onChange={handleAutoplayChange} /> Autoplay
            </label>
            <label style={{ marginLeft: 16 }}>
              <input type="checkbox" checked={videoMuted} onChange={handleVideoMutedChange} /> Muted
            </label>
          </div>
          <div style={{ display: 'flex', gap: 40 }}>
            <div style={{ flex: 1 }}>
              <div className="md-title" style={{ marginBottom: 8 }}>Select player</div>
              <ul className="md-list">
                {ratioOptions.map(option => (
                  <li key={option.value} className="md-list-item">
                    <label>
                      <input type="radio" value={option.value} checked={selectedPlayerType === option.value} onChange={handlePlayerRatioChange} />
                      <span style={{ marginLeft: 8 }}>{option.label}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
            <div style={{ flex: 1 }}>
              <div className="md-title" style={{ marginBottom: 8 }}>Select line</div>
              <ul className="md-list">
                {[0, 1, 2].map(index => (
                  <li key={index} className="md-list-item">
                    <label>
                      <input type="radio" value={index} checked={selectedLineIndex === index} onChange={handleLineRatioChange} />
                      <span style={{ marginLeft: 8 }}>Line {index}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <span className={`md-chip ${speedStats.signalStrength >= 2 ? 'success' : 'error'}`}>Signal: {speedStats.signalStrength}</span>
            <span style={{ marginLeft: 8 }} className="md-chip">Bitrate: {speedStats.avgSpeed} KB/s</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', marginTop: 12 }}>
            <label>Volume</label>
            <input type="range" min={0} max={1} step={0.01} value={videoVolume} onChange={handleVolumeChange} style={{ width: 200, marginLeft: 8 }} />
          </div>
        </div>
        <div className="md-card">
          <div className="md-title">Player</div>
          <div ref={containerRef} style={{ position: 'relative', width: '480px', height: '270px' }}></div>
        </div>
      </div>
    </div>
  );
}

export default UniversalPlayerTest;
