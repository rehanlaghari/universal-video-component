import { useEffect, useRef, useState } from "react";
import NanoStreamPlayer from "../../lib/players/NanoStreamPlayer";
import streamConfigFile from '../../assets/stream_config_sample.json';
import { StreamConfigPayload } from "../../lib/utils/StreamConfigPayloadInterface";
import StreamConfigAdapter from "../../lib/utils/StreamConfigAdapter";
import { VideoEvents } from "../../lib/constants";
import { useSearchParams } from "react-router-dom";
import "./Material.css";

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
      <div className="md-appbar">NanoPlayer Test</div>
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
              <input type="checkbox" checked={autoplayEnabled} onChange={handleCheckBoxChange} /> Autoplay
            </label>
          </div>
          <div>
            <div className="md-title" style={{ marginBottom: 8 }}>Select stream</div>
            <ul className="md-list">
              {[0, 1, 2].map(index => (
                <li key={index} className="md-list-item">
                  <label>
                    <input type="radio" value={index} checked={selectedStreamIndex === index} onChange={handleRatioBtnChange} />
                    <span style={{ marginLeft: 8 }}>Line {index}</span>
                  </label>
                </li>
              ))}
            </ul>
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

export default NanoPlayerTest;
