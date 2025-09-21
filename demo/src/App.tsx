import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Button,
  Container,
  CssBaseline,
  Divider,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  Chip,
  Grid,
  ButtonGroup,
  GlobalStyles,
} from '@mui/material';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import type { SelectChangeEvent } from '@mui/material/Select';
import { trackFirstFrame, FirstFrameHandle } from '../../src/utils/perf';
import { PlayerViewport } from './components/PlayerViewport';
import { StatusChips } from './components/StatusChips';
import { QoeSnackbar } from './components/QoeSnackbar';
import { MobileBottomPanel } from './components/MobileBottomPanel';
import { DesktopSidePanel } from './components/DesktopSidePanel';
import { useVideoFps } from './hooks/useVideoFps';

import type { IVideoPlayer } from '../../src';
import { UniversalStreamPlayer } from '../../src';
import { canAutoplayWithAudio } from '../../src/utils/autoplay';
import { createDefaultSpinner } from '../../src/utils/spinner';
import {
  Engine,
  StreamConfig,
  StreamConfigHelper,
  StreamEntry,
} from '../../src/config/StreamConfig';

type StatusTone = 'default' | 'success' | 'error' | 'warning' | 'info';

function useQuery() {
  return useMemo(() => new URLSearchParams(location.search), []);
}

const appTheme = createTheme({
  palette: { mode: 'light', primary: { main: '#006494' }, secondary: { main: '#0096c7' }, background: { default: '#f5f6f8' } },
  typography: { fontFamily: `'Inter', 'Roboto', 'Helvetica', 'Arial', sans-serif` },
  components: { MuiPaper: { styleOverrides: { root: { borderRadius: 16 } } } },
});

export default function App() {
  const theme = appTheme;
  const q = useQuery();
  const autoInitRef = useRef(q.get('auto') !== '0');
  const helperRef = useRef(new StreamConfigHelper());
  const deviceMobile = useMemo(() => {
    try {
      const ua = navigator.userAgent || navigator.vendor || (window as any).opera || '';
      const uaMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);
      const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      return uaMobile || coarse;
    } catch { return false; }
  }, []);

  const [config, setConfig] = useState<StreamConfig | null>(null);
  const [streams, setStreams] = useState<StreamEntry[]>([]);
  const [selectedEngine, setSelectedEngine] = useState<Engine>('theo');
  const [vid, setVid] = useState<string>('');
  const [status, setStatus] = useState('idle');
  const [mobile, setMobile] = useState(false);
  const [hasPlayer, setHasPlayer] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [firstFrameState, setFirstFrameState] = useState<
    | { type: 'idle' }
    | { type: 'measuring'; startedAt: number }
    | { type: 'success'; elapsed: number }
    | { type: 'timeout' }
    | { type: 'error'; message: string }
  >({ type: 'idle' });

  const playerRef = useRef<IVideoPlayer | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const firstFrameTrackerRef = useRef<FirstFrameHandle | null>(null);
  const lastActiveSelectionRef = useRef<{ engine: Engine; vid: string } | null>(null);
  const currentPreviewRef = useRef<string | null>(null);
  const playSeqRef = useRef(0);
  const suppressAutoPlayingRef = useRef(false);
  const [mobilePanelHeight, setMobilePanelHeight] = useState<number>(220);
  const dragStateRef = useRef({ dragging: false, startY: 0, startHeight: 220, minHeight: 120, maxHeight: 0 });

  const fps = useVideoFps(containerRef as any, status);
  const [bucket, setBucket] = useState<any | null>(null);
  const [softDecoding, setSoftDecoding] = useState<boolean>(false);
  const [showQoe, setShowQoe] = useState<boolean>(true);
  const [muted, setMuted] = useState<boolean>(false);
  const [smartAllowed, setSmartAllowed] = useState<boolean | null>(null);
  const [smartPath, setSmartPath] = useState<'audio' | 'muted' | null>(null);
  // Rolling log of engine/byteplus events; newest at end
  const [eventLog, setEventLog] = useState<string[]>([]);
  const appendEvent = useCallback((label: string) => {
    setEventLog((prev) => {
      const next = [...prev, label];
      // keep last 50 only
      if (next.length > 50) next.shift();
      return next;
    });
  }, []);
  const latestEngineEvent = useMemo(() => {
    for (let i = eventLog.length - 1; i >= 0; i--) { if (eventLog[i].startsWith('engine:')) return eventLog[i]; }
    return undefined;
  }, [eventLog]);
  const latestByteplusEvent = useMemo(() => {
    for (let i = eventLog.length - 1; i >= 0; i--) { if (eventLog[i].startsWith('byteplus:')) return eventLog[i]; }
    return undefined;
  }, [eventLog]);

  const availableStreams = useMemo(
    () => streams.filter((entry) => entry.engine === selectedEngine),
    [streams, selectedEngine],
  );

  const statusTone: StatusTone = useMemo(() => {
    if (!status) return 'default';
    if (status.startsWith('error')) return 'error';
    if (status === 'ready') return 'info';
    if (status === 'playing') return 'success';
    if (status === 'paused' || status === 'stopped') return 'warning';
    return 'default';
  }, [status]);

  useEffect(() => {
    const helper = helperRef.current;
    helper.load().then((cfg) => {
      setConfig(cfg);
      const loadedStreams = cfg.streams || [];
      setStreams(loadedStreams);
      const qEngine = q.get('engine');
      const hasTheo = loadedStreams.some((s) => s.engine === 'theo');
      const engineCandidate: Engine = (qEngine === 'nano' || qEngine === 'byteplus' || qEngine === 'theo') ? (qEngine as Engine) : (hasTheo ? 'theo' : (loadedStreams[0]?.engine ?? 'theo'));
      setSelectedEngine(engineCandidate);
      const qVid = q.get('vid');
      const byQuery = loadedStreams.find((entry: any) => entry.streamId === qVid && entry.engine === engineCandidate);
      const initialVid = (byQuery ?? loadedStreams.find((entry) => entry.engine === engineCandidate) as any)?.streamId ?? '';
      setVid(initialVid);
    }).catch(() => setStatus('error:config'));
  }, [q]);

  useEffect(() => {
    if (!availableStreams.length) { if (vid !== '') setVid(''); return; }
    if (!availableStreams.some((entry: any) => entry.streamId === vid)) {
      setVid((availableStreams[0] as any).streamId);
    }
  }, [availableStreams, vid]);

  useEffect(() => { setMobile(deviceMobile); }, [deviceMobile]);
  useEffect(() => { const root = document.documentElement; if (mobile) root.classList.add('mobile'); else root.classList.remove('mobile'); }, [mobile]);
  useEffect(() => () => { firstFrameTrackerRef.current?.cancel(); playerRef.current?.destroyInner?.(); }, []);
  // Compute autoplay capability early so panels can show Yes/No (no dash)
  useEffect(() => {
    let mounted = true;
    canAutoplayWithAudio().then((ok) => { if (mounted) setSmartAllowed(!!ok); }).catch(() => { if (mounted) setSmartAllowed(false); });
    return () => { mounted = false; };
  }, []);

  const startFirstFrameTracking = useCallback((container: HTMLDivElement) => {
    firstFrameTrackerRef.current?.cancel();
    const tracker = trackFirstFrame(container);
    firstFrameTrackerRef.current = tracker;
    setFirstFrameState({ type: 'measuring', startedAt: tracker.startedAt });
    tracker.promise.then((result) => {
      if (firstFrameTrackerRef.current !== tracker) return;
      firstFrameTrackerRef.current = null;
      if (result.status === 'success') { setFirstFrameState({ type: 'success', elapsed: result.elapsed }); return; }
      if (result.status === 'timeout') { setFirstFrameState({ type: 'timeout' }); return; }
      if (result.status === 'error') { setFirstFrameState({ type: 'error', message: result.message }); return; }
      setFirstFrameState({ type: 'idle' });
    });
    return tracker;
  }, []);

  const init = useCallback(async () => {
    if (!config) return;
    if (!containerRef.current) { setStatus('error:container'); return; }
    playSeqRef.current++; suppressAutoPlayingRef.current = false;
    const entry = (availableStreams.find((item: any) => item.streamId === vid) as any) ?? availableStreams[0];
    if (!entry) { setStatus('error:no-stream'); return; }
    setStatus('initializing'); setHasPlayer(false); setFirstFrameState({ type: 'idle' }); setBucket(null);
    firstFrameTrackerRef.current?.cancel(); firstFrameTrackerRef.current = null; setZoom(1);
    currentPreviewRef.current = entry.previewImage ?? null;
    if (!playerRef.current) {
      const usp = new UniversalStreamPlayer(containerRef.current, config.players);
      const off = usp.subscribe((ev) => {
        if (!ev) return;
        if (ev.kind === 'status') {
          setStatus(ev.status);
          const m = (ev as any)?.detail?.muted;
          if (typeof m === 'boolean') setMuted(m);
        }
        if (ev.kind === 'telemetry' && (ev as any).type === 'autoplay:audio-capable') {
          try { setSmartAllowed(!!(ev as any).data?.allowed); } catch {}
        }
        if (ev.kind === 'telemetry' && ev.type === 'qoe:bucket') {
          setBucket(ev.data);
        }
        if (ev.kind === 'telemetry' && ev.type === 'byteplus:soft-decoding') {
          setSoftDecoding(!!ev.data?.enabled);
        }
        // Capture engine and underlying BytePlus events
        if (ev.kind === 'telemetry') {
          const t = (ev as any).type as string;
          if (t && t.startsWith('engine:')) {
            const info = { ...(ev as any).data } as any;
            const label = t;
            try { console.log('[UVC Demo] Event:', label, info); } catch {}
            appendEvent(label);
          }
        }
      });
      // Optionally store `off` if you want to clean up on unmount
      playerRef.current = usp;
      // Attach a default spinner element managed by the player
      try { playerRef.current.setSpinner(createDefaultSpinner()); } catch {}
    }
    playerRef.current.setPreviewImage(currentPreviewRef.current);
    try {
      try { playerRef.current.showSpinner(); } catch {}
      await (playerRef.current as any).initPlayer(entry);
      setStatus('ready'); setHasPlayer(true);
      lastActiveSelectionRef.current = { engine: (entry as any).engine, vid: (entry as any).streamId };
      try { playerRef.current.hideSpinner(); } catch {}
    } catch { setStatus('error:init'); setHasPlayer(false); }
  }, [availableStreams, config, vid]);

  const play = useCallback(async () => {
    if (status === 'playing') return;
    const player = playerRef.current; if (!player) { setStatus('error:play'); setFirstFrameState({ type: 'error', message: 'Player not initialised' }); return; }
    suppressAutoPlayingRef.current = false;
    const mySeq = ++playSeqRef.current;
    const container = containerRef.current; if (!container) { setStatus('error:container'); setFirstFrameState({ type: 'error', message: 'Missing container element' }); return; }
    const tracker = startFirstFrameTracking(container);
    try { player.showSpinner(); } catch {}
    try {
      await player.play();
      if (mySeq === playSeqRef.current && !suppressAutoPlayingRef.current) { setStatus('playing'); }
    } catch { tracker?.cancel(); setStatus('error:play'); setFirstFrameState({ type: 'error', message: 'Playback failed' }); }
  }, [startFirstFrameTracking, status]);

  const smartPlayAudio = useCallback(async () => {
    const player = playerRef.current as any;
    if (!player || typeof player.smartPlay !== 'function') return;
    try {
      try { player.showSpinner(); } catch {}
      await player.smartPlay(true);
      const finalMuted = !!player.getMuted?.();
      setSmartPath(finalMuted ? 'muted' : 'audio');
      setStatus('playing');
    } catch { /* ignore */ }
    finally { try { playerRef.current?.hideSpinner(); } catch {} }
  }, []);

  const smartPlayMuted = useCallback(async () => {
    const player = playerRef.current as any;
    if (!player || typeof player.smartPlay !== 'function') return;
    try {
      try { player.showSpinner(); } catch {}
      await player.smartPlay(false);
      setSmartAllowed(null);
      const finalMuted = !!player.getMuted?.();
      setSmartPath(finalMuted ? 'muted' : 'audio');
      setStatus('playing');
    } catch { /* ignore */ }
    finally { try { playerRef.current?.hideSpinner(); } catch {} }
  }, []);

  const pause = useCallback(async () => {
    try { playSeqRef.current++; suppressAutoPlayingRef.current = true; await playerRef.current?.pause(); setStatus('paused'); if (firstFrameState.type === 'measuring') { firstFrameTrackerRef.current?.cancel(); firstFrameTrackerRef.current = null; } try { playerRef.current?.hideSpinner(); } catch {} } catch { setStatus('error:pause'); }
  }, [firstFrameState]);

  const stop = useCallback(async () => {
    try { playSeqRef.current++; suppressAutoPlayingRef.current = true; await playerRef.current?.stop(); setStatus('stopped'); if (firstFrameState.type === 'measuring') { firstFrameTrackerRef.current?.cancel(); firstFrameTrackerRef.current = null; } if (playerRef.current) { try { playerRef.current.hideSpinner(); } catch {} const previewUrl = currentPreviewRef.current && currentPreviewRef.current.length ? currentPreviewRef.current : null; playerRef.current.setPreviewImage(previewUrl); } } catch { setStatus('error:stop'); }
  }, [firstFrameState]);

  const destroy = useCallback(async () => {
    try {
      playSeqRef.current++;
      suppressAutoPlayingRef.current = true;
      await (playerRef.current as any)?.destroyInner?.();
      setStatus('destroyed');
    } catch { setStatus('error:destroy'); }
    finally {
      try { playerRef.current?.hideSpinner(); } catch {}
      setHasPlayer(false);
      setFirstFrameState({ type: 'idle' });
      firstFrameTrackerRef.current?.cancel();
      firstFrameTrackerRef.current = null;
      lastActiveSelectionRef.current = null;
      setZoom(1);
      currentPreviewRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!autoInitRef.current) return; if (!config) return; if (!availableStreams.length) return; if (!vid) return; autoInitRef.current = false; void init();
  }, [availableStreams, config, init, vid]);

  const handleEngineChange = (_: unknown, value: Engine | null) => { if (!value) return; setSelectedEngine(value); };
  const handleVidChange = (event: SelectChangeEvent<string>) => { setVid(event.target.value); };

  const clampZoom = (value: number) => Math.min(3, Math.max(0.5, value));
  const handleZoomIn = useCallback(() => { setZoom((prev) => { const next = clampZoom(prev + 0.1); if (next !== prev) { try { playerRef.current?.zoomIn(next - prev); } catch {} } return next; }); }, []);
  const handleZoomOut = useCallback(() => { setZoom((prev) => { const next = clampZoom(prev - 0.1); if (next !== prev) { try { playerRef.current?.zoomOut(prev - next); } catch {} } return next; }); }, []);
  const handleZoomReset = useCallback(() => { setZoom((prev) => { if (prev !== 1) { try { playerRef.current?.resetZoom(); } catch {} } return 1; }); }, []);
  const handleMute = useCallback(() => { try { playerRef.current?.setMuted(true); setMuted(true); } catch {} }, []);
  const handleUnmute = useCallback(() => { try { playerRef.current?.setMuted(false); setMuted(false); } catch {} }, []);

  const firstFrameMeta = useMemo(() => {
    if (firstFrameState.type === 'success') {
      const ms = firstFrameState.elapsed;
      const label = ms < 1000 ? `${ms.toFixed(0)}ms` : `${(ms / 1000).toFixed(1)}s`;
      return { label, description: `${ms.toFixed(0)} ms`, color: (ms < 1000 ? 'success' : ms < 3000 ? 'warning' : 'error') as const };
    }
    if (firstFrameState.type === 'measuring') return { label: 'Measuring…', description: 'Measuring…', color: 'info' as const };
    if (firstFrameState.type === 'timeout') return { label: 'Timed out', description: 'Timed out waiting for first frame', color: 'warning' as const };
    if (firstFrameState.type === 'error') return { label: 'Error', description: `Error: ${firstFrameState.message}`, color: 'error' as const };
    return { label: 'Not measured', description: 'No measurement yet', color: 'default' as const };
  }, [firstFrameState]);

  useEffect(() => {
    const p = playerRef.current; if (!p) return;
    if (firstFrameState.type === 'success') { try { p.hideSpinner(); } catch {} try { p.setPreviewImage(null); } catch {} }
    else if (firstFrameState.type === 'timeout' || firstFrameState.type === 'error') { try { p.hideSpinner(); } catch {} }
  }, [firstFrameState]);

  useEffect(() => {
    const p = playerRef.current; if (!p) return; if (status !== 'playing') return;
    let t: number | undefined; t = window.setTimeout(() => { try { p.hideSpinner(); } catch {} try { p.setPreviewImage(null); } catch {} if (firstFrameState.type === 'measuring' && firstFrameTrackerRef.current) { const elapsed = performance.now() - firstFrameTrackerRef.current.startedAt; setFirstFrameState({ type: 'success', elapsed }); firstFrameTrackerRef.current = null; } }, 1200);
    return () => { if (t) window.clearTimeout(t); };
  }, [status, firstFrameState]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <GlobalStyles styles={{ 'html, body': { overflowX: 'hidden', width: '100%', maxWidth: '100%', height: '100%', minHeight: '100vh', backgroundColor: '#000' }, '#root': { minHeight: '100vh', backgroundColor: '#000' }, '#player': { width: '100%', height: '100%', display: 'flex', position: 'relative' }, '#player > *': { flex: 1, width: '100%', height: '100%', minWidth: 0, minHeight: 0 }, '#player video': { width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center center', display: 'block', backgroundColor: '#000' }, '.uvc-mobile-panel--dark': { color: '#fff' }, '.uvc-mobile-panel--dark .MuiTypography-root': { color: '#fff' }, '.uvc-mobile-panel--dark .MuiFormControlLabel-root, .uvc-mobile-panel--dark .MuiFormControlLabel-label': { color: '#fff' }, '.uvc-mobile-panel--dark .MuiInputLabel-root': { color: 'rgba(255,255,255,0.85)' }, '.uvc-mobile-panel--dark .MuiOutlinedInput-root': { color: '#fff' }, '.uvc-mobile-panel--dark .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.35) !important' }, '.uvc-mobile-panel--dark .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.55) !important' }, '.uvc-mobile-panel--dark .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.75) !important' }, '.uvc-mobile-panel--dark .MuiToggleButton-root': { color: '#fff', borderColor: 'rgba(255,255,255,0.35) !important' }, '.uvc-mobile-panel--dark .MuiToggleButton-root.Mui-selected': { backgroundColor: 'rgba(255,255,255,0.18)' }, '.uvc-mobile-panel--dark .MuiDivider-root': { borderColor: 'rgba(255,255,255,0.25)' } }} />
      <Container maxWidth="xl" sx={{ py: { xs: 0, md: 0 }, px: { xs: 0, md: 0 }, minHeight: '100vh', backgroundColor: 'transparent' }}>
        <Grid container spacing={0} alignItems="stretch" sx={{ mx: { xs: mobile ? 0 : 'auto', md: 'auto' }, px: { xs: 0, md: 0 }, overflowX: 'hidden' }}>
          <Grid item xs={12} md={8} lg={9} sx={{ px: { xs: 0, md: 0 } }}>
            <Paper elevation={0} sx={{ p: 0, height: 'auto', borderRadius: 0, mx: 0, backgroundColor: 'transparent' }}>
              <Stack spacing={2} sx={{ height: '100%' }}>
                <Box sx={{ flexGrow: 0, display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-start', width: '100%' }}>
                  <PlayerViewport
                    containerRef={containerRef}
                    mobile={mobile}
                    zoom={zoom}
                    overlayTopRight={
                      <StatusChips show={true} status={status} statusTone={statusTone} firstFrameLabel={firstFrameMeta.label} firstFrameColor={firstFrameMeta.color} fps={fps} />
                    }
                    overlayBottom={
                      <>
                        {showQoe && <QoeSnackbar bucket={bucket} />}
                        <Box sx={{ position: 'absolute', left: 8, bottom: 8, display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                          {selectedEngine === 'byteplus' && softDecoding && (
                            <Chip size="small" color="info" label="Soft Decoding" />
                          )}
                        </Box>
                      </>
                    }
                  />
                </Box>
              </Stack>
            </Paper>
          </Grid>
          <Grid item xs={12} md={4} lg={3} sx={{ display: { xs: 'none', md: mobile ? 'none' : 'block' } }}>
            <DesktopSidePanel
              selectedEngine={selectedEngine}
              onEngineChange={handleEngineChange}
              availableStreams={availableStreams}
              vid={vid}
              onVidChange={handleVidChange}
              init={() => void init()}
              play={() => void play()}
              smartPlayAudio={() => void smartPlayAudio()}
              smartPlayMuted={() => void smartPlayMuted()}
              pause={() => void pause()}
              stop={() => void stop()}
              destroy={() => void destroy()}
              mute={handleMute}
              unmute={handleUnmute}
              muted={muted}
              autoplayAllowed={smartAllowed}
              hasPlayer={hasPlayer}
              zoom={zoom}
              onZoomIn={handleZoomIn}
              onZoomOut={handleZoomOut}
              onZoomReset={handleZoomReset}
              firstFrameDescription={firstFrameMeta.description}
              showQoe={showQoe}
              onToggleQoe={() => setShowQoe((v) => !v)}
            />
          </Grid>
        </Grid>
      </Container>
      {mobile && (
        <MobileBottomPanel
          show={mobile}
          selectedEngine={selectedEngine}
          onEngineChange={handleEngineChange}
          availableStreams={availableStreams}
          vid={vid}
          onVidChange={handleVidChange}
          init={() => void init()}
          play={() => void play()}
          smartPlayAudio={() => void smartPlayAudio()}
          smartPlayMuted={() => void smartPlayMuted()}
          pause={() => void pause()}
          stop={() => void stop()}
          destroy={() => void destroy()}
          mute={handleMute}
          unmute={handleUnmute}
          muted={muted}
          autoplayAllowed={smartAllowed}
          hasPlayer={hasPlayer}
          zoom={zoom}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onZoomReset={handleZoomReset}
          firstFrameDescription={firstFrameMeta.description}
          showQoe={showQoe}
          onToggleQoe={() => setShowQoe((v) => !v)}
        />
      )}
      {/* Standalone event chip positioned below the snackbar (off-screen) */}
      <Box sx={{ position: 'fixed', right: 12, bottom: -12, zIndex: 6 }}>
        {(latestEngineEvent || latestByteplusEvent) && (
          <Chip size="small" color="default" label={(latestEngineEvent || latestByteplusEvent)!} sx={{ bgcolor: 'rgba(0,0,0,0.7)', color: '#fff', border: '1px solid rgba(255,255,255,0.2)' }} />
        )}
      </Box>
    </ThemeProvider>
  );
}
