import React, { useCallback, useRef, useState } from 'react';
import { Box, Button, ButtonGroup, Divider, FormControl, FormControlLabel, InputLabel, MenuItem, Select, Stack, Switch, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import type { Engine, StreamEntry } from '../../config/StreamConfig';

export function MobileBottomPanel({
  show,
  selectedEngine,
  onEngineChange,
  availableStreams,
  vid,
  onVidChange,
  mobile,
  deviceMobile,
  init,
  play,
  pause,
  stop,
  destroy,
  hasPlayer,
  zoom,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  firstFrameDescription,
}: {
  show: boolean;
  selectedEngine: Engine;
  onEngineChange: (e: unknown, value: Engine | null) => void;
  availableStreams: StreamEntry[];
  vid: string;
  onVidChange: (e: any) => void;
  mobile: boolean;
  deviceMobile: boolean;
  init: () => void;
  play: () => void;
  pause: () => void;
  stop: () => void;
  destroy: () => void;
  hasPlayer: boolean;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  firstFrameDescription: string;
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
          <Typography variant="subtitle1" color="text.primary">Configuration</Typography>
          <ToggleButtonGroup color="primary" exclusive fullWidth size="small" value={selectedEngine} onChange={onEngineChange}>
            <ToggleButton value="theo">THEOplayer</ToggleButton>
            <ToggleButton value="byteplus">BytePlus Player</ToggleButton>
            <ToggleButton value="nano">Nano Player</ToggleButton>
          </ToggleButtonGroup>
          <FormControl fullWidth disabled={!availableStreams.length}>
            <InputLabel id="stream-select-label">Stream</InputLabel>
            <Select id="vidSelectMobile" labelId="stream-select-label" label="Stream" value={availableStreams.some((e) => e.vid === vid) ? vid : (availableStreams[0]?.vid ?? '')} onChange={onVidChange}>
              {availableStreams.map((entry) => (
                <MenuItem key={entry.vid} value={entry.vid}>{entry.vid}</MenuItem>
              ))}
            </Select>
          </FormControl>
          {!deviceMobile && (
            <FormControlLabel control={<Switch checked={mobile} onChange={() => { /* no-op in panel; handled in app */ }} />} label={mobile ? 'Mobile 9:16 preview' : 'Desktop 16:9 preview'} />
          )}

          <Divider />

          <Stack spacing={1.5}>
            <Typography variant="subtitle1" color="text.primary">Playback Controls</Typography>
            <ButtonGroup orientation="vertical" fullWidth disableElevation>
              <Button variant="contained" onClick={init} disabled={!vid}>Init Player</Button>
              <Button variant="outlined" onClick={play} disabled={!hasPlayer}>Play</Button>
              <Button variant="outlined" onClick={pause} disabled={!hasPlayer}>Pause</Button>
              <Button variant="outlined" onClick={stop} disabled={!hasPlayer}>Stop</Button>
              <Button variant="outlined" color="secondary" onClick={destroy} disabled={!hasPlayer}>Destroy</Button>
            </ButtonGroup>
            <ButtonGroup variant="outlined" size="small">
              <Button onClick={onZoomOut} disabled={!hasPlayer || zoom <= 0.5}>Zoom -</Button>
              <Button onClick={onZoomIn} disabled={!hasPlayer || zoom >= 3}>Zoom +</Button>
              <Button onClick={onZoomReset} disabled={zoom === 1}>Reset</Button>
            </ButtonGroup>
            <Typography variant="body2" color="text.secondary">Zoom level: {(zoom * 100).toFixed(0)}%</Typography>
            <Typography variant="body2" color="text.secondary">First frame latency: {firstFrameDescription}</Typography>
          </Stack>
        </Stack>
      </Box>
    </Box>
  );
}
