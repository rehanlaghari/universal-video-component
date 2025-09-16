import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Button,
  Container,
  CssBaseline,
  Divider,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  Chip,
  Grid,
  ButtonGroup,
  GlobalStyles,
} from '@mui/material';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import type { SelectChangeEvent } from '@mui/material/Select';
import { createFirstFrameTracker, FirstFrameTracker } from './firstFrame';
import { PlayerViewport } from './components/PlayerViewport';
import { StatusChips } from './components/StatusChips';
import { MobileBottomPanel } from './components/MobileBottomPanel';
import { useVideoFps } from './hooks/useVideoFps';

import { NanoStreamPlayer } from '../players/NanoStreamPlayer';
import { ByteplusPlayer } from '../players/ByteplusPlayer';
import { TheoPlayer } from '../players/TheoPlayer';
import type { IVideoPlayer } from '../interfaces';
import {
  Engine,
  StreamConfig,
  StreamConfigHelper,
  StreamEntry,
} from '../config/StreamConfig';

// First-frame tracking moved to ./firstFrame

type StatusTone = 'default' | 'success' | 'error' | 'warning' | 'info';

function useQuery() {
  return useMemo(() => new URLSearchParams(location.search), []);
}

// (removed inline implementation)

const appTheme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#006494',
    },
    secondary: {
      main: '#0096c7',
    },
    background: {
      default: '#f5f6f8',
    },
  },
  typography: {
    fontFamily: `'Inter', 'Roboto', 'Helvetica', 'Arial', sans-serif`,
  },
  components: {
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: 16,
        },
      },
    },
  },
});

export default function App() {
  const theme = appTheme;
  const q = useQuery();
  const autoInitRef = useRef(q.get('auto') !== '0');
  const mobileInitRef = useRef(false);
  const helperRef = useRef(new StreamConfigHelper());
  const deviceMobile = useMemo(() => {
    try {
      const ua = navigator.userAgent || navigator.vendor || (window as any).opera || '';
      const uaMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);
      const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      return uaMobile || coarse;
    } catch {
      return false;
    }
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
  const firstFrameTrackerRef = useRef<FirstFrameTracker | null>(null);
  const lastActiveSelectionRef = useRef<{ engine: Engine; vid: string } | null>(null);
  const currentPreviewRef = useRef<string | null>(null);
  // Mobile overlay panel height (in px)
  const [mobilePanelHeight, setMobilePanelHeight] = useState<number>(220);
  const dragStateRef = useRef({ dragging: false, startY: 0, startHeight: 220, minHeight: 120, maxHeight: 0 });

  const compactScreen = useMediaQuery(theme.breakpoints.down('md'));
  const fps = useVideoFps(containerRef as any, status);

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
    helper
      .load()
      .then((cfg) => {
        setConfig(cfg);
        const loadedStreams = cfg.streams || [];
        setStreams(loadedStreams);

        const qEngine = q.get('engine');
        let engineCandidate: Engine | null = null;
        if (qEngine === 'nano' || qEngine === 'byteplus' || qEngine === 'theo') {
          engineCandidate = qEngine;
        } else {
          // Prefer THEOplayer by default if available, otherwise first stream's engine
          const hasTheo = loadedStreams.some((s) => s.engine === 'theo');
          engineCandidate = (hasTheo ? 'theo' : (loadedStreams[0]?.engine ?? 'theo')) as Engine;
        }
        setSelectedEngine(engineCandidate);

        const qVid = q.get('vid');
        const byQuery = loadedStreams.find(
          (entry) => entry.vid === qVid && entry.engine === engineCandidate,
        );
        const initialVid = (byQuery ?? loadedStreams.find((entry) => entry.engine === engineCandidate))?.vid ?? '';
        setVid(initialVid);
      })
      .catch(() => setStatus('error:config'));
  }, [q]);

  useEffect(() => {
    if (!availableStreams.length) {
      if (vid !== '') setVid('');
      return;
    }
    if (!availableStreams.some((entry) => entry.vid === vid)) {
      setVid(availableStreams[0].vid);
    }
  }, [availableStreams, vid]);

  useEffect(() => {
    if (mobileInitRef.current) return;
    mobileInitRef.current = true;

    const qMobile = q.get('mobile');
    if (qMobile === '1' || deviceMobile) {
      setMobile(true);
      return;
    }
    if (qMobile === '0') {
      setMobile(deviceMobile ? true : false);
      return;
    }

    try {
      const saved = window.localStorage.getItem('uvc:mode');
      if (saved === 'mobile') {
        setMobile(true);
        return;
      }
      if (saved === 'pc') {
        setMobile(false);
        return;
      }
    } catch {
      // ignore storage errors
    }

    setMobile(deviceMobile ? true : compactScreen);
  }, [compactScreen, deviceMobile, q]);

  useEffect(() => {
    const root = document.documentElement;
    if (mobile) root.classList.add('mobile');
    else root.classList.remove('mobile');
    try {
      window.localStorage.setItem('uvc:mode', mobile ? 'mobile' : 'pc');
    } catch {
      // ignore failures
    }
  }, [mobile]);

  useEffect(() => () => {
    firstFrameTrackerRef.current?.cancel();
    playerRef.current?.destroyAll();
  }, []);

  const startFirstFrameTracking = useCallback((container: HTMLDivElement) => {
    firstFrameTrackerRef.current?.cancel();
    const tracker = createFirstFrameTracker(container);
    firstFrameTrackerRef.current = tracker;
    setFirstFrameState({ type: 'measuring', startedAt: tracker.startedAt });
    tracker.promise.then((result) => {
      if (firstFrameTrackerRef.current !== tracker) return;
      firstFrameTrackerRef.current = null;
      if (result.status === 'success') {
        setFirstFrameState({ type: 'success', elapsed: result.elapsed });
        return;
      }
      if (result.status === 'timeout') {
        setFirstFrameState({ type: 'timeout' });
        return;
      }
      if (result.status === 'error') {
        setFirstFrameState({ type: 'error', message: result.message });
        return;
      }
      setFirstFrameState({ type: 'idle' });
    });
    return tracker;
  }, []);

  const init = useCallback(async () => {
    if (!config) return;
    if (!containerRef.current) {
      setStatus('error:container');
      return;
    }

    const entry = availableStreams.find((item) => item.vid === vid) ?? availableStreams[0];
    if (!entry) {
      setStatus('error:no-stream');
      playerRef.current?.setSpinner(false);
      return;
    }

    setStatus('initializing');
    setHasPlayer(false);
    setFirstFrameState({ type: 'idle' });
    firstFrameTrackerRef.current?.cancel();
    firstFrameTrackerRef.current = null;
    setZoom(1);
    currentPreviewRef.current = entry.previewImage ?? null;

    if (playerRef.current) {
      try {
        await playerRef.current.destroyAll();
      } catch {
        // ignore destroy errors when reinitialising
      }
      playerRef.current = null;
    }

    if (entry.engine === 'nano') {
      const finalConfig = helperRef.current.buildNanoConfig(config, entry);
      const np = new NanoStreamPlayer(containerRef.current, '/js/nanoplayer.5.min.js');
      np.setPlayerCallbackEvents((type: string) => setStatus(type));
      playerRef.current = np;
      playerRef.current.setPreviewImage(currentPreviewRef.current);
      playerRef.current.setUnmuteOverlay({ label: 'Tap to unmute', subLabel: 'Sound is off due to autoplay policy', position: 'center' });
      playerRef.current.setMuted(true);
      playerRef.current.setSpinner(true);
      try {
        await np.initPlayer('init', JSON.stringify(finalConfig));
        setStatus('ready');
        setHasPlayer(true);
        lastActiveSelectionRef.current = { engine: entry.engine, vid: entry.vid };
        playerRef.current?.setSpinner(false);
      } catch {
        setStatus('error:init');
        setHasPlayer(false);
        playerRef.current?.setSpinner(false);
      }
      return;
    }

    if (entry.engine === 'byteplus') {
      const flvUrl = helperRef.current.expandByteplusFlv(entry);
      if (!flvUrl) {
        setStatus('error:no-flv');
        playerRef.current?.setSpinner(false);
        return;
      }
      const bp = new ByteplusPlayer(
        containerRef.current,
        '/js/veplayer/index.min.js',
        '/js/veplayer/index.min.css',
      );
      bp.setPlayerCallbackEvents((type: string) => setStatus(type));
      playerRef.current = bp;
      playerRef.current.setPreviewImage(currentPreviewRef.current);
      playerRef.current.setUnmuteOverlay({ label: 'Tap to unmute', subLabel: 'Sound is off due to autoplay policy', position: 'center' });
      playerRef.current.setMuted(true);
      playerRef.current.setSpinner(true);
      try {
        await bp.initPlayer('init', flvUrl);
        setStatus('ready');
        setHasPlayer(true);
        lastActiveSelectionRef.current = { engine: entry.engine, vid: entry.vid };
        playerRef.current?.setSpinner(false);
      } catch {
        setStatus('error:init');
        setHasPlayer(false);
        playerRef.current?.setSpinner(false);
      }
      return;
      }

    if (entry.engine === 'theo') {
      // Backward-compatible: compute THEO source if helper doesn't expose getTheoSource
      const computeTheoSource = (e: StreamEntry) => {
        const t: any = (e as any).theo || {};
        if (t.sources && t.sources.length) return { sources: t.sources };
        if (t.src && t.type) return { sources: [t] }; // preserve extra fields like streamAccountId
        if (t.src) return { src: t.src, type: t.type };
        if (e.vid && /^(https?:)?\/+/.test(e.vid)) return { src: e.vid } as any;
        return {} as any;
      };
      const helperAny: any = helperRef.current as any;
      const theoSource = typeof helperAny.getTheoSource === 'function' ? helperAny.getTheoSource(entry) : computeTheoSource(entry);
      if (!theoSource.src && !theoSource.sources) {
        setStatus('error:no-src');
        playerRef.current?.setSpinner(false);
        return;
      }
      const cfgTheo = config.players?.theoPlayer;
      const THEO_LICENSE = cfgTheo?.license || 'sZP7IYe6T6fL3QPKIDI1CZzz0uacFSa_3Kf-CS0iTOklCSerCL0cIuRz3SR6FOPlUY3zWokgbgjNIOf9fKPe3Qac3L3eFSCrID0-3QxgTOz_IlUKFD0L3SBL3L46Cl4e36fVfK4_bQgZCYxNWoryIQXzImf90Sbt0u5Z3lai0u5i0Oi6Io4pIYP1UQgqWgjeCYxgflEc3LhZ0ubk0ler3S0iFOPeWok1dDrLYtA1Ioh6TgV6v6fVfKcqCoXVdQjLUOfVfGxEIDjiWQXrIYfpCoj-fgzVfKxqWDXNWG3ybojkbK3gflNWf6E6FOPVWo31WQ1qbta6FOPzdQ4qbQc1sD4ZFK3qWmPUFOPLIQ-LflNWfK1zWDikfgzVfG3gWKxydDkibK4LbogqW6f9UwPkImi6IK41Uw4ZIY06Tg-Uya';
      const libraryLocation = cfgTheo?.libraryLocation || '/js/theoplayer/';
      const theoScript = `${libraryLocation.replace(/\/$/, '')}/THEOplayer.chromeless.js`;
      const theoCss = undefined as unknown as string | undefined;
      const tp = new TheoPlayer(
        containerRef.current,
        THEO_LICENSE,
        libraryLocation,
        theoScript,
        theoCss,
      );
      tp.setPlayerCallbackEvents((type: string) => setStatus(type));
      playerRef.current = tp;
      playerRef.current.setPreviewImage(currentPreviewRef.current);
      playerRef.current.setUnmuteOverlay({ label: 'Tap to unmute', subLabel: 'Sound is off due to autoplay policy', position: 'center' });
      playerRef.current.setSpinner(true);
      try {
        const payload = theoSource.sources ? { sources: theoSource.sources } : { src: theoSource.src, type: theoSource.type };
        await tp.initPlayer('init', JSON.stringify(payload));
        setStatus('ready');
        setHasPlayer(true);
        lastActiveSelectionRef.current = { engine: entry.engine, vid: entry.vid };
        playerRef.current?.setSpinner(false);
      } catch {
        setStatus('error:init');
        setHasPlayer(false);
        playerRef.current?.setSpinner(false);
      }
      return;
    }

    setStatus('error:engine');
    playerRef.current?.setSpinner(false);
  }, [availableStreams, config, vid]);

  const play = useCallback(async () => {
    // Ignore if already playing
    if (status === 'playing') return;

    const player = playerRef.current;
    if (!player) {
      setStatus('error:play');
      setFirstFrameState({ type: 'error', message: 'Player not initialised' });
      return;
    }
    const container = containerRef.current;
    if (!container) {
      setStatus('error:container');
      setFirstFrameState({ type: 'error', message: 'Missing container element' });
      return;
    }
    // If resuming from pause, don't track first-frame again; just resume
    if (status === 'paused') {
      try {
        await player.play();
        player.setSpinner(false);
        setStatus('playing');
      } catch {
        setStatus('error:play');
        setFirstFrameState({ type: 'error', message: 'Playback failed' });
      }
      return;
    }

    const tracker = startFirstFrameTracking(container);
    try { player.setSpinner(true); } catch {}
    try {
      await player.play();
      setStatus('playing');
    } catch {
      tracker?.cancel();
      setStatus('error:play');
      setFirstFrameState({ type: 'error', message: 'Playback failed' });
    }
  }, [startFirstFrameTracking, status]);

  const pause = useCallback(async () => {
    try {
      await playerRef.current?.pause();
      setStatus('paused');
      try { playerRef.current?.setSpinner(false); } catch {}
    } catch {
      setStatus('error:pause');
    }
  }, []);

  const stop = useCallback(async () => {
    try {
      await playerRef.current?.stop();
      setStatus('stopped');
      if (firstFrameState.type === 'measuring') {
        firstFrameTrackerRef.current?.cancel();
        firstFrameTrackerRef.current = null;
      }
      if (playerRef.current) {
        playerRef.current.setSpinner(false);
        const previewUrl = currentPreviewRef.current && currentPreviewRef.current.length
          ? currentPreviewRef.current
          : null;
        playerRef.current.setPreviewImage(previewUrl);
      }
    } catch {
      setStatus('error:stop');
    }
  }, [firstFrameState]);

  // Drag handlers for the mobile configuration bottom panel
  const attachDragListeners = useCallback(() => {
    const onMove = (ev: PointerEvent) => {
      const s = dragStateRef.current;
      if (!s.dragging) return;
      const dy = ev.clientY - s.startY;
      const next = Math.max(s.minHeight, Math.min(s.maxHeight, s.startHeight - dy));
      setMobilePanelHeight(next);
    };
    const onEnd = () => {
      dragStateRef.current.dragging = false;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
  }, []);

  const handlePanelHandlePointerDown = useCallback<React.PointerEventHandler<HTMLDivElement>>(
    (e) => {
      if (!mobile) return;
      e.preventDefault();
      dragStateRef.current.dragging = true;
      dragStateRef.current.startY = e.clientY;
      dragStateRef.current.startHeight = mobilePanelHeight;
      dragStateRef.current.maxHeight = Math.floor(window.innerHeight * 0.85);
      attachDragListeners();
    },
    [attachDragListeners, mobile, mobilePanelHeight],
  );

  const destroy = useCallback(async () => {
    try {
      await playerRef.current?.destroyAll();
      setStatus('destroyed');
    } catch {
      setStatus('error:destroy');
    } finally {
      try { playerRef.current?.setSpinner(false); } catch {}
      playerRef.current = null;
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
    if (!autoInitRef.current) return;
    if (!config) return;
    if (!availableStreams.length) return;
    if (!vid) return;
    autoInitRef.current = false;
    void init();
  }, [availableStreams, config, init, vid]);

  const handleEngineChange = (_: unknown, value: Engine | null) => {
    if (!value) return;
    setSelectedEngine(value);
  };

  const handleVidChange = (event: SelectChangeEvent<string>) => {
    setVid(event.target.value);
  };

  const handleMobileChange = (_: React.ChangeEvent<HTMLInputElement>, checked: boolean) => {
    if (deviceMobile) {
      // Force mobile mode on device; ignore attempts to disable
      setMobile(true);
      return;
    }
    setMobile(checked);
  };

  const clampZoom = (value: number) => Math.min(3, Math.max(0.5, value));
  const handleZoomIn = useCallback(() => {
    setZoom((prev) => {
      const next = clampZoom(prev + 0.1);
      if (next !== prev) {
        try { playerRef.current?.zoomIn(next - prev); } catch {
          // ignore errors from player-specific zoom implementations
        }
      }
      return next;
    });
  }, []);
  const handleZoomOut = useCallback(() => {
    setZoom((prev) => {
      const next = clampZoom(prev - 0.1);
      if (next !== prev) {
        try { playerRef.current?.zoomOut(prev - next); } catch {
          // ignore errors from player-specific zoom implementations
        }
      }
      return next;
    });
  }, []);
  const handleZoomReset = useCallback(() => {
    try { playerRef.current?.resetZoom(); } catch {}
    setZoom(1);
  }, []);

  useEffect(() => {
    const player = playerRef.current;
    if (!player) {
      lastActiveSelectionRef.current = null;
      currentPreviewRef.current = null;
      return;
    }
    const last = lastActiveSelectionRef.current;
    if (!last) {
      lastActiveSelectionRef.current = { engine: selectedEngine, vid };
      return;
    }
    if (last.engine === selectedEngine && last.vid === vid) return;

    let cancelled = false;
    const switchPlayer = async () => {
      try {
        player.setSpinner(false);
      } catch {
        // ignore spinner errors during switch
      }
      try {
        await player.pause();
      } catch {
        // ignore pause errors during switch
      }
      try {
        await player.destroyAll();
      } catch {
        // ignore destroy errors during switch
      }
      if (cancelled) return;
      if (playerRef.current === player) {
        playerRef.current = null;
      }
      setHasPlayer(false);
      setStatus('destroyed');
      setFirstFrameState({ type: 'idle' });
      firstFrameTrackerRef.current?.cancel();
      firstFrameTrackerRef.current = null;
      lastActiveSelectionRef.current = null;
      setZoom(1);
      currentPreviewRef.current = null;
    };

    switchPlayer();

    return () => {
      cancelled = true;
    };
  }, [selectedEngine, vid]);

  const firstFrameMeta = useMemo(() => {
    if (firstFrameState.type === 'success') {
      return {
        label: `${Math.round(firstFrameState.elapsed)} ms`,
        description: `${firstFrameState.elapsed.toFixed(1)} ms`,
        color: 'success' as const,
      };
    }
    if (firstFrameState.type === 'measuring') {
      return {
        label: 'Measuring…',
        description: 'Measuring…',
        color: 'info' as const,
      };
    }
    if (firstFrameState.type === 'timeout') {
      return {
        label: 'Timed out',
        description: 'Timed out waiting for first frame',
        color: 'warning' as const,
      };
    }
    if (firstFrameState.type === 'error') {
      return {
        label: 'Error',
        description: `Error: ${firstFrameState.message}`,
        color: 'error' as const,
      };
    }
    return {
      label: 'Not measured',
      description: 'No measurement yet',
      color: 'default' as const,
    };
  }, [firstFrameState]);

  // Fade out preview and stop spinner once first frame arrives
  useEffect(() => {
    const p = playerRef.current;
    if (!p) return;
    if (firstFrameState.type === 'success') {
      try { p.setSpinner(false); } catch {}
      try { p.setPreviewImage(null); } catch {}
    } else if (firstFrameState.type === 'timeout' || firstFrameState.type === 'error') {
      try { p.setSpinner(false); } catch {}
      // keep preview as fallback on timeout/error
    }
  }, [firstFrameState]);

  // Fallback: if status turns 'playing' but we didn't capture a first frame event
  // (some SDKs render video outside tracked subtree), hide spinner/preview after a short delay.
  useEffect(() => {
    const p = playerRef.current;
    if (!p) return;
    if (status !== 'playing') return;
    let t: number | undefined;
    t = window.setTimeout(() => {
      try { p.setSpinner(false); } catch {}
      try { p.setPreviewImage(null); } catch {}
      // If BytePlus or other SDKs didn't trigger first-frame hooks, mark success here so chips show a value
      if (firstFrameState.type === 'measuring' && firstFrameTrackerRef.current) {
        const elapsed = performance.now() - firstFrameTrackerRef.current.startedAt;
        setFirstFrameState({ type: 'success', elapsed });
        firstFrameTrackerRef.current = null;
      }
    }, 1200);
    return () => { if (t) window.clearTimeout(t); };
  }, [status, firstFrameState]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <GlobalStyles
        styles={{
          'html, body': {
            overflowX: 'hidden',
            width: '100%',
            maxWidth: '100%',
            height: '100%',
            minHeight: '100vh',
            backgroundColor: '#000',
          },
          '#root': {
            minHeight: '100vh',
            backgroundColor: '#000',
          },
          '#player': {
            width: '100%',
            height: '100%',
            display: 'flex',
            position: 'relative',
          },
          '#player > *': {
            flex: 1,
            width: '100%',
            height: '100%',
            minWidth: 0,
            minHeight: 0,
          },
          '#player video': {
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center center',
            display: 'block',
            backgroundColor: '#000',
          },
          // Dark overlay panel readability (use when panel has class 'uvc-mobile-panel--dark')
          '.uvc-mobile-panel--dark': {
            color: '#fff',
          },
          '.uvc-mobile-panel--dark .MuiTypography-root': {
            color: '#fff',
          },
          '.uvc-mobile-panel--dark .MuiFormControlLabel-root, .uvc-mobile-panel--dark .MuiFormControlLabel-label': {
            color: '#fff',
          },
          '.uvc-mobile-panel--dark .MuiInputLabel-root': {
            color: 'rgba(255,255,255,0.85)',
          },
          '.uvc-mobile-panel--dark .MuiOutlinedInput-root': {
            color: '#fff',
          },
          '.uvc-mobile-panel--dark .MuiOutlinedInput-notchedOutline': {
            borderColor: 'rgba(255,255,255,0.35) !important',
          },
          '.uvc-mobile-panel--dark .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: 'rgba(255,255,255,0.55) !important',
          },
          '.uvc-mobile-panel--dark .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: 'rgba(255,255,255,0.75) !important',
          },
          '.uvc-mobile-panel--dark .MuiToggleButton-root': {
            color: '#fff',
            borderColor: 'rgba(255,255,255,0.35) !important',
          },
          '.uvc-mobile-panel--dark .MuiToggleButton-root.Mui-selected': {
            backgroundColor: 'rgba(255,255,255,0.18)',
          },
          '.uvc-mobile-panel--dark .MuiDivider-root': {
            borderColor: 'rgba(255,255,255,0.25)',
          },
        }}
      />
      {/* Top title removed; status and first-frame float on video */}

      <Container
        maxWidth="xl"
        sx={{
          py: { xs: 0, md: 0 },
          px: { xs: 0, md: 0 },
          minHeight: '100vh',
          backgroundColor: 'transparent',
        }}
      >
        <Grid
          container
          spacing={0}
          alignItems="stretch"
          sx={{ mx: { xs: mobile ? 0 : 'auto', md: 'auto' }, px: { xs: 0, md: 0 }, overflowX: 'hidden' }}
        >
          <Grid item xs={12} md={8} lg={9} sx={{ px: { xs: 0, md: 0 } }}>
            <Paper
              elevation={0}
              sx={{
                p: 0,
                height: 'auto',
                borderRadius: 0,
                mx: 0,
                backgroundColor: 'transparent',
              }}
            >
              <Stack spacing={2} sx={{ height: '100%' }}>
                <Box
                  sx={{
                    flexGrow: 0,
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'flex-start',
                    width: '100%',
                  }}
                >
                  <PlayerViewport
                    containerRef={containerRef}
                    mobile={mobile}
                    zoom={zoom}
                    overlayTopRight={<StatusChips show={true} status={status} statusTone={statusTone} firstFrameLabel={firstFrameMeta.label} firstFrameColor={firstFrameMeta.color} fps={fps} />}
                  />
                </Box>
              </Stack>
            </Paper>
          </Grid>

          {/* Hide side configuration panel to keep rest of screen black */}
          <Grid item xs={12} md={4} lg={3} sx={{ display: 'none' }}>
            <Paper elevation={2} sx={{ p: { xs: 2, md: 3 }, display: 'flex', flexDirection: 'column', gap: 3 }}>
              <Stack spacing={2}>
                <Typography variant="subtitle1" color="text.secondary">
                  Configuration
                </Typography>
                <ToggleButtonGroup
                  color="primary"
                  exclusive
                  fullWidth
                  size="small"
                  value={selectedEngine}
                  onChange={handleEngineChange}
                >
                  <ToggleButton value="theo">THEOplayer</ToggleButton>
                  <ToggleButton value="byteplus">BytePlus Player</ToggleButton>
                  <ToggleButton value="nano">Nano Player</ToggleButton>
                </ToggleButtonGroup>
                <FormControl fullWidth disabled={!availableStreams.length}>
                  <InputLabel id="stream-select-label">Stream</InputLabel>
                  <Select
                    id="vidSelect"
                    labelId="stream-select-label"
                    label="Stream"
                    value={availableStreams.some((e) => e.vid === vid) ? vid : (availableStreams[0]?.vid ?? '')}
                    onChange={handleVidChange}
                  >
                    {availableStreams.map((entry) => (
                      <MenuItem key={entry.vid} value={entry.vid}>
                        {entry.vid}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                {!deviceMobile && (
                  <FormControlLabel
                    control={<Switch checked={mobile} onChange={handleMobileChange} />}
                    label={mobile ? 'Mobile 9:16 preview' : 'Desktop 16:9 preview'}
                  />
                )}
              </Stack>

              <Divider />

              <Stack spacing={2}>
                <Typography variant="subtitle1" color="text.secondary">
                  Playback Controls
                </Typography>
                <ButtonGroup orientation="vertical" fullWidth disableElevation>
                  <Button variant="contained" onClick={() => void init()} disabled={!vid}>
                    Init Player
                  </Button>
                  <Button variant="outlined" onClick={() => void play()} disabled={!hasPlayer}>
                    Play
                  </Button>
                  <Button variant="outlined" onClick={() => void pause()} disabled={!hasPlayer}>
                    Pause
                  </Button>
                  <Button variant="outlined" onClick={() => void stop()} disabled={!hasPlayer}>
                    Stop
                  </Button>
                  <Button variant="outlined" color="secondary" onClick={() => void destroy()} disabled={!hasPlayer}>
                    Destroy
                  </Button>
                </ButtonGroup>
                <ButtonGroup variant="outlined" size="small">
                  <Button onClick={handleZoomOut} disabled={!hasPlayer || zoom <= 0.5}>
                    Zoom -
                  </Button>
                  <Button onClick={handleZoomIn} disabled={!hasPlayer || zoom >= 3}>
                    Zoom +
                  </Button>
                  <Button onClick={handleZoomReset} disabled={zoom === 1}>
                    Reset
                  </Button>
                </ButtonGroup>
                <Typography variant="body2" color="text.secondary">
                  Zoom level: {(zoom * 100).toFixed(0)}%
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  First frame latency: {firstFrameMeta.description}
                </Typography>
              </Stack>
            </Paper>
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
          mobile={mobile}
          deviceMobile={deviceMobile}
          init={() => void init()}
          play={() => void play()}
          pause={() => void pause()}
          stop={() => void stop()}
          destroy={() => void destroy()}
          hasPlayer={hasPlayer}
          zoom={zoom}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onZoomReset={handleZoomReset}
          firstFrameDescription={firstFrameMeta.description}
        />
      )}
    </ThemeProvider>
  );
}
