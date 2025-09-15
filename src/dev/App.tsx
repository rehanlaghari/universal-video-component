import { useEffect, useMemo, useRef, useState } from 'react';
import { NanoStreamPlayer } from '../players/NanoStreamPlayer';
import { ByteplusPlayer } from '../players/ByteplusPlayer';
import type { IVideoPlayer } from '../interfaces';
import { StreamConfig, StreamConfigHelper, StreamEntry } from '../config/StreamConfig';

function useQuery() {
  return useMemo(() => new URLSearchParams(location.search), []);
}

export default function App() {
  const [config, setConfig] = useState<StreamConfig | null>(null);
  const [streams, setStreams] = useState<StreamEntry[]>([]);
  const [vid, setVid] = useState<string>('');
  const [status, setStatus] = useState('idle');
  const [mobile, setMobile] = useState(false);
  const [scale, setScale] = useState(1);
  const playerRef = useRef<IVideoPlayer | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const q = useQuery();

  useEffect(() => {
    const helper = new StreamConfigHelper();
    helper.load()
      .then(cfg => {
        setConfig(cfg);
        const all = cfg.streams || [];
        setStreams(all);
        const qVid = q.get('vid');
        setVid(qVid && all.find(s => s.vid === qVid) ? qVid : all[0]?.vid || '');
      })
      .catch(() => setStatus('error:config'));
  }, [q]);

  useEffect(() => {
    // Restore mode from localStorage; query param overrides
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('uvc:mode') : null;
    if (saved === 'mobile') setMobile(true);
    if (saved === 'pc') setMobile(false);
    const qMobile = q.get('mobile');
    if (qMobile === '1') setMobile(true);
    if (qMobile === '0') setMobile(false);
  }, [q]);

  useEffect(() => {
    if (mobile) document.documentElement.classList.add('mobile');
    else document.documentElement.classList.remove('mobile');
    // Persist preference
    try { window.localStorage.setItem('uvc:mode', mobile ? 'mobile' : 'pc'); } catch {}
  }, [mobile]);

  // Recalculate scale for mobile so the 480x960 fits viewport width and height
  useEffect(() => {
    const MOBILE_W = 480;
    const MOBILE_H = 960;
    const calc = () => {
      if (!mobile) { setScale(1); return; }
      const vw = typeof window !== 'undefined' ? window.innerWidth : MOBILE_W;
      const vh = typeof window !== 'undefined' ? window.innerHeight : MOBILE_H;
      const s = Math.min(vw / MOBILE_W, vh / MOBILE_H);
      setScale(s);
    };
    calc();
    window.addEventListener('resize', calc);
    window.addEventListener('orientationchange', calc);
    return () => {
      window.removeEventListener('resize', calc);
      window.removeEventListener('orientationchange', calc);
    };
  }, [mobile]);

  useEffect(() => () => { playerRef.current?.destroyAll(); }, []);

  const init = async () => {
    if (!config) return;
    const helper = new StreamConfigHelper();
    const selected = streams.find(s => s.vid === vid);
    if (!selected) { setStatus('error:no-stream'); return; }

    // Destroy previous player if switching engines
    if (playerRef.current) {
      try { await playerRef.current.destroyAll(); } catch {}
      playerRef.current = null;
    }

    if (selected.engine === 'nano') {
      const finalConfig = helper.buildNanoConfig(config, selected);
      const np = new NanoStreamPlayer(containerRef.current!, '/js/nanoplayer.5.min.js');
      np.setPlayerCallbackEvents((type: string) => setStatus(type));
      playerRef.current = np;
      try {
        await np.initPlayer('init', JSON.stringify(finalConfig));
        setStatus('ready');
      } catch { setStatus('error:init'); }
      return;
    }

    if (selected.engine === 'byteplus') {
      const flvUrl = helper.expandByteplusFlv(selected);
      if (!flvUrl) { setStatus('error:no-flv'); return; }
      const bp = new ByteplusPlayer(containerRef.current!, '/js/veplayer/index.min.js', '/js/veplayer/index.min.css');
      bp.setPlayerCallbackEvents((type: string) => setStatus(type));
      playerRef.current = bp;
      try {
        await bp.initPlayer('init', flvUrl);
        setStatus('ready');
      } catch { setStatus('error:init'); }
      return;
    }
  };

  const play = async () => { try { await playerRef.current?.play(); setStatus('playing'); } catch { setStatus('error:play'); } };
  const pause = async () => { try { await playerRef.current?.pause(); setStatus('paused'); } catch { setStatus('error:pause'); } };
  const stop = async () => { try { await playerRef.current?.stop(); setStatus('stopped'); } catch { setStatus('error:stop'); } };
  const destroy = async () => { try { await playerRef.current?.destroyAll(); setStatus('destroyed'); } catch { setStatus('error:destroy'); } };

  useEffect(() => {
    if (q.get('auto') !== '0' && streams.length) init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streams]);

  return (
    <>
      <div className="container" style={{
        paddingTop: 0,
        display: 'flex',
        justifyContent: 'center',
        alignItems: mobile ? 'flex-start' : 'center',
        minHeight: '100vh'
      }}>
        {/* Wrapper spans full viewport on mobile to avoid side margins; fixed on PC */}
        <div style={{
          position: 'relative',
          width: mobile ? '100vw' as any : 1920,
          height: mobile ? '100vh' as any : 1080,
          margin: 0,
          background: 'rgba(255,255,255,0.7)'
        }}>
          {/* Fixed logical stage (video surface). Scale only this on mobile. */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: '50%',
              width: mobile ? 480 : 1920,
              height: mobile ? 960 : 1080,
              transform: mobile ? `translateX(-50%) scale(${scale})` : 'translateX(-50%)',
              transformOrigin: 'top center'
            }}
          >
            <div id="player" ref={containerRef} style={{ width: '100%', height: '100%' }} />
          </div>

          {/* Bottom overlay: Select Stream + Mobile/PC toggle + controls */}
          <div style={{
            position: 'absolute',
            left: '50%',
            bottom: 0,
            width: mobile ? `${480 * scale}px` : 1920,
            transform: 'translateX(-50%)',
            background: 'rgba(255,255,255,0.95)',
            color: '#111',
            padding: '8px 12px',
            boxSizing: 'border-box',
            zIndex: 2,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <label htmlFor="vidSelect" style={{ fontSize: mobile ? 16 : 14, opacity: 0.9 }}>Select Stream</label>
              <select id="vidSelect" value={vid} onChange={e => setVid(e.target.value)}
                style={{ flex: '1 1 240px', padding: '10px 12px', borderRadius: 4, border: '1px solid rgba(0,0,0,0.2)', background: '#fff', color: '#111', fontSize: mobile ? 16 : 14 }}>
                {streams.map(s => (<option key={s.vid} value={s.vid}>{s.vid} ({s.engine})</option>))}
              </select>

              {/* Mobile/PC toggle */}
              <label htmlFor="mobileToggle" style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                <input id="mobileToggle" type="checkbox" checked={mobile} onChange={e => setMobile(e.currentTarget.checked)} />
                <span style={{ fontSize: mobile ? 16 : 14 }}>{mobile ? 'Mobile 480x960' : 'PC 1920x1080'}</span>
              </label>

              {/* Controls */}
              <div style={{ display: 'flex', gap: 6, marginLeft: 'auto' }}>
                <button onClick={init} className="mdc-button mdc-button--raised"><span className="mdc-button__label">Init</span></button>
                <button onClick={play} className="mdc-button mdc-button--outlined"><span className="mdc-button__label">Play</span></button>
                <button onClick={pause} className="mdc-button mdc-button--outlined"><span className="mdc-button__label">Pause</span></button>
                <button onClick={stop} className="mdc-button mdc-button--outlined"><span className="mdc-button__label">Stop</span></button>
                <button onClick={destroy} className="mdc-button mdc-button--outlined"><span className="mdc-button__label">Destroy</span></button>
              </div>
            </div>
            <div id="status" style={{ marginTop: 6, fontSize: 13, opacity: 0.9 }}>status: {status}</div>
          </div>
        </div>
      </div>
    </>
  );
}
