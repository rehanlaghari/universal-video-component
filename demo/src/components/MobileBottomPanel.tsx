import React, { useCallback, useRef, useState } from 'react';
import { Box, Button, ButtonGroup, Divider, FormControl, InputLabel, MenuItem, Select, Stack, ToggleButton, ToggleButtonGroup, Typography, Switch, FormControlLabel } from '@mui/material';
import type { Engine, StreamEntry } from '../../../src/config/StreamConfig';

export function MobileBottomPanel({
  show,
  selectedEngine,
  onEngineChange,
  availableStreams,
  vid,
  onVidChange,
  init,
  play,
  pause,
  stop,
  smartPlayAudio,
  smartPlayMuted,
  destroy,
  mute,
  unmute,
  muted,
  hasPlayer,
  autoplayAllowed,
  zoom,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  firstFrameDescription,
  showQoe,
  onToggleQoe,
}: {
  show: boolean;
  selectedEngine: Engine;
  onEngineChange: (e: unknown, value: Engine | null) => void;
  availableStreams: StreamEntry[];
  vid: string;
  onVidChange: (e: any) => void;
  init: () => void;
  play: () => void;
  pause: () => void;
  stop: () => void;
  smartPlayAudio: () => void;
  smartPlayMuted: () => void;
  destroy: () => void;
  mute: () => void;
  unmute: () => void;
  muted: boolean;
  hasPlayer: boolean;
  autoplayAllowed?: boolean | null;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  firstFrameDescription: string;
  showQoe: boolean;
  onToggleQoe: () => void;
}) {
  const defaultHeight = Math.max(
    220,
    Math.floor((typeof window !== 'undefined' ? window.innerHeight : 0) * 0.5) || 220,
  );
  const [height, setHeight] = useState<number>(defaultHeight);
  const dragRef = useRef({ dragging: false, startY: 0, startHeight: defaultHeight, maxHeight: 0 });

  const attachDragListeners = useCallback(() => {
    const onMove = (ev: PointerEvent) => {
      const s = dragRef.current;
      if (!s.dragging) return;
      const dy = ev.clientY - s.startY;
      const next = Math.max(120, Math.min(s.maxHeight, s.startHeight - dy));
      setHeight(next);
    };
    const onEnd = () => {
      dragRef.current.dragging = false;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
  }, []);

  const onHandleDown = useCallback<React.PointerEventHandler<HTMLDivElement>>((e) => {
    e.preventDefault();
    dragRef.current.dragging = true;
    dragRef.current.startY = e.clientY;
    dragRef.current.startHeight = height;
    dragRef.current.maxHeight = Math.floor(window.innerHeight * 0.85);
    attachDragListeners();
  }, [attachDragListeners, height]);

  if (!show) return null;

  return (
    <Box
      className="uvc-mobile-panel"
      sx={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        height: `${height}px`,
        background: 'rgba(255,255,255,0.9)',
        borderTopLeftRadius: 12,
        borderTopRightRadius: 12,
        boxShadow: 6,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        zIndex: 1200,
      }}
    >
      <Box onPointerDown={onHandleDown} sx={{ height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'ns-resize', touchAction: 'none' }}>
        <Box sx={{ width: 36, height: 4, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.3)' }} />
      </Box>
      <Box sx={{ flex: 1, overflowY: 'auto', p: 2 }}>
        <Stack spacing={2}>
          <ToggleButtonGroup color="primary" exclusive fullWidth size="small" value={selectedEngine} onChange={onEngineChange}>
            <ToggleButton value="theo">THEOplayer</ToggleButton>
            <ToggleButton value="byteplus">BytePlus Player</ToggleButton>
            <ToggleButton value="nano">Nano Player</ToggleButton>
          </ToggleButtonGroup>
          <FormControl fullWidth disabled={!availableStreams.length}>
            <InputLabel id="stream-select-label">Stream</InputLabel>
            <Select id="vidSelectMobile" labelId="stream-select-label" label="Stream" value={availableStreams.some((e: any) => (e as any).streamId === vid) ? vid : ((availableStreams[0] as any)?.streamId ?? '')} onChange={onVidChange}>
              {availableStreams.map((entry) => (
                <MenuItem key={(entry as any).streamId} value={(entry as any).streamId}>{(entry as any).streamId}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="body2" color="text.secondary">Autoplay Audio:</Typography>
            <Typography variant="body2" fontWeight={600}>{autoplayAllowed ? 'Yes' : 'No'}</Typography>
          </Box>
          {/* Manual mobile/desktop toggle removed */}

          <Divider />

          <Stack spacing={1.5}>
            <ButtonGroup orientation="vertical" fullWidth disableElevation>
              <Button variant="contained" onClick={init} disabled={!vid}>Init Player</Button>
            </ButtonGroup>
            <ButtonGroup fullWidth variant="outlined" disableElevation>
              <Button onClick={play} disabled={!hasPlayer}>Play</Button>
              <Button onClick={smartPlayAudio} disabled={!hasPlayer}>Smart Play (Audio)</Button>
              <Button onClick={smartPlayMuted} disabled={!hasPlayer}>Smart Play (Muted)</Button>
            </ButtonGroup>
            <ButtonGroup orientation="vertical" fullWidth disableElevation>
              <Button variant="outlined" onClick={pause} disabled={!hasPlayer}>Pause</Button>
              <Button variant="outlined" onClick={stop} disabled={!hasPlayer}>Stop</Button>
              <Button variant="outlined" color="secondary" onClick={destroy} disabled={!hasPlayer}>Destroy</Button>
            </ButtonGroup>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <ButtonGroup variant="outlined" size="small">
                <Button variant={muted ? 'contained' : 'outlined'} onClick={mute} disabled={!hasPlayer}>Mute</Button>
                <Button variant={!muted ? 'contained' : 'outlined'} onClick={unmute} disabled={!hasPlayer}>Unmute</Button>
              </ButtonGroup>
              <Box sx={{ ml: 'auto' }}>
                <FormControlLabel control={<Switch size="small" checked={showQoe} onChange={onToggleQoe} />} label="Show QoE" />
              </Box>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'nowrap' }}>
              <ButtonGroup variant="outlined" size="small">
                <Button onClick={onZoomOut} disabled={!hasPlayer || zoom <= 0.5}>Zoom -</Button>
                <Button onClick={onZoomIn} disabled={!hasPlayer || zoom >= 3}>Zoom +</Button>
                <Button onClick={onZoomReset} disabled={zoom === 1}>Reset</Button>
              </ButtonGroup>
              <Typography variant="body2" color="text.secondary" sx={{ ml: 'auto' }}>Zoom: {(zoom * 100).toFixed(0)}%</Typography>
            </Box>
          </Stack>
        </Stack>
      </Box>
    </Box>
  );
}
