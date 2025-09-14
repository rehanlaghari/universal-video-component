import { useEffect, useRef, useState } from "react";
import ZoomComponent from "../../lib/ZoomComponent";
import UniversalPlayer from "../../lib/UniversalPlayer";
import streamConfigFile from '../../assets/stream_config_sample.json';
import { StreamConfigPayload } from "../../lib/utils/StreamConfigPayloadInterface";
import StreamConfigAdapter from "../../lib/utils/StreamConfigAdapter";
import "./Material.css";
const { streams } = streamConfigFile as { streams: StreamConfigPayload };
const streamConfigAdapter = new StreamConfigAdapter(streams);


const ZoomTest = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<UniversalPlayer | null>(null);
  const [currentScale, setCurrentScale] = useState(1);

  useEffect(() => {
    if (containerRef.current && !playerRef.current) {
      playerRef.current = new UniversalPlayer('/', containerRef.current, streamConfigAdapter);

      const player = playerRef.current;
      player.setVid('D051').then(() => {
        player.play();
      }).catch((err) => {
        // expected error in development because of React strict mode
        console.log(err);
      })

    }

    return () => {
      if (playerRef.current) {
        playerRef.current.destory();
        playerRef.current = null;
      }
    }
  }, []);

  const onScaleClick = () => {
    if (currentScale === 1) {
      setCurrentScale(2)
    } else {
      setCurrentScale(1)
    }
  }

  return (
    <div>
      <div className="md-appbar">Zoom Test</div>
      <div className="md-container">
        <div className="md-card" style={{ marginBottom: 16 }}>
          <div className="md-title">Controls</div>
          <div className="md-actions">
            <button className="md-button" onClick={onScaleClick}>Toggle Zoom</button>
          </div>
        </div>
        <div className="md-card">
          <div className="md-title">Player</div>
          <ZoomComponent ref={containerRef} scale={currentScale}></ZoomComponent>
        </div>
      </div>
    </div>
  );
}

export default ZoomTest;
