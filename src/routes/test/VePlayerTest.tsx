import { useEffect, useRef, useState } from "react";
import ByteplusPlayer from "../../lib/players/ByteplusPlayer";
import { VideoEvents } from "../../lib/constants";
import "./Material.css";

const VePlayerTest = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<ByteplusPlayer | null>(null);
  const [url, setUrl] = useState('');
  const [autoplay, setAutoplay] = useState(true);
  const [muted, setMuted] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'playing' | 'paused' | 'error'>('idle');

  useEffect(() => {
    if (containerRef.current && !playerRef.current) {
      playerRef.current = new ByteplusPlayer('/', containerRef.current);
      const p = playerRef.current;

      p.on(VideoEvents.Loading, () => setStatus('loading'));
      p.on(VideoEvents.Play, () => setStatus('playing'));
      p.on(VideoEvents.Pause, () => setStatus('paused'));
      p.on(VideoEvents.Error, () => setStatus('error'));
      p.on(VideoEvents.UC_BROWSER_PLAY, () => {
        // user gesture required
        setMuted(true);
      });

      if (autoplay && url) {
        p.setSrc(url).then(() => p.play()).catch(console.warn);
      }
    }

    return () => {
      if (playerRef.current) {
        playerRef.current.destory();
        playerRef.current = null;
      }
    }
  }, []);

  const onPlay = async () => {
    const p = playerRef.current;
    if (!p) return;
    if (p.getSrc() === url) {
      await p.play();
    } else {
      await p.setSrc(url);
      await p.play();
    }
  };

  const onPause = async () => {
    playerRef.current?.pause();
  };

  const onDestroy = () => {
    playerRef.current?.destory();
  };

  const onMutedChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.checked;
    setMuted(val);
    playerRef.current?.setMuted(val);
  };

  const chipCls = status === 'playing' ? 'success' : status === 'error' ? 'error' : '';

  return (
    <div>
      <div className="md-appbar">VePlayer Test</div>
      <div className="md-container">
        <div className="md-card" style={{ marginBottom: 16 }}>
          <div className="md-title">Controls</div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
            <label>FLV URL</label>
            <input type="text" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://.../live.flv" style={{ width: 420 }} />
            <label style={{ marginLeft: 16 }}>
              <input type="checkbox" checked={autoplay} onChange={(e) => setAutoplay(e.target.checked)} /> Autoplay
            </label>
            <label style={{ marginLeft: 16 }}>
              <input type="checkbox" checked={muted} onChange={onMutedChange} /> Muted
            </label>
          </div>
          <div className="md-actions">
            <button className="md-button" onClick={onPlay}>Play</button>
            <button className="md-button tonal" onClick={onPause}>Pause</button>
            <button className="md-button tonal" onClick={onDestroy}>Destroy</button>
            <span style={{ marginLeft: 'auto' }} className={`md-chip ${chipCls}`}>Status: {status}</span>
          </div>
        </div>
        <div className="md-card">
          <div className="md-title">Player</div>
          <div ref={containerRef} style={{ position: 'relative', width: '480px', height: '270px' }}></div>
        </div>
      </div>
    </div>
  );
};

export default VePlayerTest;

