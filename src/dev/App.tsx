import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppBar,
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
  Toolbar,
  GlobalStyles,
} from '@mui/material';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import type { SelectChangeEvent } from '@mui/material/Select';

import { NanoStreamPlayer } from '../players/NanoStreamPlayer';
import { ByteplusPlayer } from '../players/ByteplusPlayer';
import type { IVideoPlayer } from '../interfaces';
import {
  Engine,
  StreamConfig,
  StreamConfigHelper,
  StreamEntry,
} from '../config/StreamConfig';

type FirstFrameTrackerResult =
  | { status: 'success'; elapsed: number }
  | { status: 'timeout' }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

type FirstFrameTracker = {
  startedAt: number;
  promise: Promise<FirstFrameTrackerResult>;
  cancel: () => void;
};

type StatusTone = 'default' | 'success' | 'error' | 'warning' | 'info';

function useQuery() {
  return useMemo(() => new URLSearchParams(location.search), []);
}

function createFirstFrameTracker(container: HTMLElement, timeoutMs = 15000): FirstFrameTracker {
  const startedAt = performance.now();
  let finished = false;
  let resolveFn: (result: FirstFrameTrackerResult) => void = () => {};
  const cleanups: Array<() => void> = [];
  const seen = new WeakSet<HTMLVideoElement>();
  let timeoutId: ReturnType<typeof window.setTimeout> | undefined;
  let observer: MutationObserver | undefined;

  const cleanupAll = () => {
    observer?.disconnect();
    cleanups.splice(0).forEach((fn) => {
      try {
        fn();
      } catch {
        /* ignore */
      }
    });
    if (timeoutId) window.clearTimeout(timeoutId);
  };

  const finish = (result: FirstFrameTrackerResult) => {
    if (finished) return;
    finished = true;
    cleanupAll();
    resolveFn(result);
  };

  const handleFirstFrame = () => {
    finish({ status: 'success', elapsed: performance.now() - startedAt });
  };

  const attachToVideo = (video: HTMLVideoElement | null | undefined) => {
    if (!video || finished || seen.has(video)) return;
    seen.add(video);

    const onPlaying = () => handleFirstFrame();
    const onLoadedData = () => handleFirstFrame();
    const onTimeUpdate = () => handleFirstFrame();

    video.addEventListener('playing', onPlaying, { once: true });
    video.addEventListener('loadeddata', onLoadedData, { once: true });
    video.addEventListener('timeupdate', onTimeUpdate, { once: true });

    cleanups.push(() => {
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('loadeddata', onLoadedData);
      video.removeEventListener('timeupdate', onTimeUpdate);
    });

    if (
      video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
      (!video.paused || video.currentTime > 0)
    ) {
      handleFirstFrame();
    }
  };

  const inspectNode = (node: Node) => {
    if (finished) return;
    if (node instanceof HTMLVideoElement) {
      attachToVideo(node);
      return;
    }
    if (node instanceof HTMLElement) {
      node.querySelectorAll('video').forEach((vid) => attachToVideo(vid));
    }
  };

  observer = new MutationObserver((records) => {
    records.forEach((record) => {
      record.addedNodes.forEach((node) => inspectNode(node));
    });
  });
  observer.observe(container, { childList: true, subtree: true });

  container.querySelectorAll('video').forEach((vid) => attachToVideo(vid));

  if (timeoutMs > 0) {
    timeoutId = window.setTimeout(() => finish({ status: 'timeout' }), timeoutMs);
  }

  const promise = new Promise<FirstFrameTrackerResult>((resolve) => {
    resolveFn = resolve;
  });

  return {
    startedAt,
    promise,
    cancel: () => finish({ status: 'cancelled' }),
  };
}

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

  const [config, setConfig] = useState<StreamConfig | null>(null);
  const [streams, setStreams] = useState<StreamEntry[]>([]);
  const [selectedEngine, setSelectedEngine] = useState<Engine>('nano');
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

  const compactScreen = useMediaQuery(theme.breakpoints.down('md'));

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
        const engineCandidate =
          qEngine === 'nano' || qEngine === 'byteplus'
            ? qEngine
            : loadedStreams[0]?.engine ?? 'nano';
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
    if (qMobile === '1') {
      setMobile(true);
      return;
    }
    if (qMobile === '0') {
      setMobile(false);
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

    setMobile(compactScreen);
  }, [compactScreen, q]);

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

    setStatus('error:engine');
    playerRef.current?.setSpinner(false);
  }, [availableStreams, config, vid]);

  const play = useCallback(async () => {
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
    const tracker = startFirstFrameTracking(container);
    try {
      await player.play();
      setStatus('playing');
    } catch {
      tracker?.cancel();
      setStatus('error:play');
      setFirstFrameState({ type: 'error', message: 'Playback failed' });
    }
  }, [startFirstFrameTracking]);

  const pause = useCallback(async () => {
    try {
      await playerRef.current?.pause();
      setStatus('paused');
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

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <GlobalStyles
        styles={{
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
            display: 'block',
            backgroundColor: '#000',
          },
        }}
      />
      <AppBar position="static" elevation={0} color="primary" sx={{ borderRadius: 0 }}>
        <Toolbar
          sx={{
            display: 'flex',
            gap: 2,
            width: '100%',
            maxWidth: mobile ? 480 : '1200px',
            mx: 'auto',
            px: { xs: 2, md: 3 },
          }}
        >
          <Typography variant="h6" sx={{ flexGrow: 1 }}>
            Universal Video Testbed
          </Typography>
          <Chip
            label={`Status: ${status}`}
            color={statusTone === 'default' ? 'default' : statusTone}
            sx={{ fontWeight: 500 }}
          />
          <Chip
            label={`First frame: ${firstFrameMeta.label}`}
            color={firstFrameMeta.color}
            variant={firstFrameMeta.color === 'default' ? 'outlined' : 'filled'}
            sx={{ fontWeight: 500 }}
          />
        </Toolbar>
      </AppBar>

      <Container
        maxWidth="xl"
        sx={{
          py: { xs: 3, md: 5 },
          px: { xs: mobile ? 0 : 2, md: 2 },
        }}
      >
        <Grid container spacing={3} alignItems="stretch" sx={{ mx: { xs: mobile ? 0 : 'auto', md: 'auto' }, px: { xs: 0, md: 0 } }}>
          <Grid
            item
            xs={12}
            md={8}
            lg={9}
            sx={{
              px: { xs: 0, md: 0 },
              '& > .MuiPaper-root': {
                borderRadius: mobile ? 0 : 2,
              },
            }}
          >
            <Paper
              elevation={4}
              sx={{
                p: { xs: mobile ? 1 : 2, md: 3 },
                height: '100%',
                borderRadius: mobile ? 0 : 2,
                mx: { xs: mobile ? 0 : 2, md: 0 },
              }}
            >
              <Stack spacing={2} sx={{ height: '100%' }}>
                <Box
                  sx={{
                    flexGrow: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '100%',
                  }}
                >
                  <Box
                    sx={{
                      position: 'relative',
                      width: '100%',
                      maxWidth: mobile ? '100%' : 960,
                      aspectRatio: mobile ? '4 / 5' : '16 / 9',
                      backgroundColor: 'common.black',
                      borderRadius: mobile ? 1.5 : 2,
                      overflow: 'hidden',
                      boxShadow: 3,
                      transform: mobile ? 'scale(0.9)' : 'none',
                      transformOrigin: 'top center',
                    }}
                  >
                    <Box sx={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
                      <Box
                        sx={{
                          position: 'absolute',
                          inset: 0,
                          transform: `scale(${zoom})`,
                          transformOrigin: 'center center',
                          transition: 'transform 0.3s ease-in-out',
                          width: '100%',
                          height: '100%',
                        }}
                      >
                        <Box
                          id="player"
                          ref={containerRef}
                          sx={{ position: 'absolute', inset: 0 }}
                        />
                      </Box>
                    </Box>
                    <Box
                      sx={{
                        position: 'absolute',
                        inset: 0,
                        display: mobile ? 'flex' : 'none',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        p: 1.5,
                        pointerEvents: 'none',
                      }}
                    >
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <Box sx={{ pointerEvents: 'auto', display: 'flex', alignItems: 'center', gap: 1, background: 'rgba(0,0,0,0.45)', borderRadius: 999, px: 1, py: 0.4 }}>
                          <Chip size="small" color="secondary" label="LIVE" sx={{ fontWeight: 600 }} />
                          <Typography variant="body2" color="white" fontWeight={500}>Table K1</Typography>
                        </Box>
                        <Box sx={{ pointerEvents: 'auto', background: 'rgba(0,0,0,0.45)', borderRadius: 10, px: 1, py: 0.4 }}>
                          <Typography variant="body2" color="white" fontWeight={600}>25</Typography>
                        </Box>
                      </Box>
                      <Box sx={{ pointerEvents: 'auto', alignSelf: 'center', background: 'rgba(0,0,0,0.4)', borderRadius: 1, px: 1.5, py: 0.5 }}>
                        <Typography variant="caption" color="white" fontWeight={500}>
                          Overlay UI placeholder
                        </Typography>
                      </Box>
                    </Box>
                  </Box>
                </Box>
              </Stack>
            </Paper>
          </Grid>

          <Grid item xs={12} md={4} lg={3}>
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
                  <ToggleButton value="nano">Nano Player</ToggleButton>
                  <ToggleButton value="byteplus">BytePlus Player</ToggleButton>
                </ToggleButtonGroup>
                <FormControl fullWidth disabled={!availableStreams.length}>
                  <InputLabel id="stream-select-label">Stream</InputLabel>
                  <Select
                    id="vidSelect"
                    labelId="stream-select-label"
                    label="Stream"
                    value={vid}
                    onChange={handleVidChange}
                  >
                    {availableStreams.map((entry) => (
                      <MenuItem key={entry.vid} value={entry.vid}>
                        {entry.vid}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <FormControlLabel
                  control={<Switch checked={mobile} onChange={handleMobileChange} />}
                  label={mobile ? 'Mobile 9:16 preview' : 'Desktop 16:9 preview'}
                />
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
    </ThemeProvider>
  );
}
