import { Box, Button, ButtonGroup, Divider, FormControl, InputLabel, MenuItem, Paper, Select, Stack, ToggleButton, ToggleButtonGroup, Typography, Switch, FormControlLabel } from '@mui/material';
import type { Engine, StreamEntry } from '../../../src/config/StreamConfig';
import React from 'react';

export function DesktopSidePanel({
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
  hasPlayer,
  muted,
  autoplayAllowed,
  zoom,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  firstFrameDescription,
  showQoe,
  onToggleQoe,
}: {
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
  hasPlayer: boolean;
  muted: boolean;
  autoplayAllowed?: boolean | null;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  firstFrameDescription: string;
  showQoe: boolean;
  onToggleQoe: () => void;
}) {
  return (
    <Paper elevation={2} sx={{ p: { xs: 2, md: 3 }, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Stack spacing={2}>
        <ToggleButtonGroup
          color="primary"
          exclusive
          fullWidth
          size="small"
          value={selectedEngine}
          onChange={onEngineChange}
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
            value={availableStreams.some((e: any) => (e as any).streamId === vid) ? vid : ((availableStreams[0] as any)?.streamId ?? '')}
            onChange={onVidChange}
          >
            {availableStreams.map((entry) => (
              <MenuItem key={(entry as any).streamId} value={(entry as any).streamId}>
                {(entry as any).streamId}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="body2" color="text.secondary">Autoplay Audio:</Typography>
          <Typography variant="body2" fontWeight={600}>{autoplayAllowed ? 'Yes' : 'No'}</Typography>
        </Box>
      </Stack>

      <Divider />

      <Stack spacing={2}>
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
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <ButtonGroup variant="outlined" size="small">
            <Button onClick={onZoomOut} disabled={!hasPlayer || zoom <= 0.5}>Zoom -</Button>
            <Button onClick={onZoomIn} disabled={!hasPlayer || zoom >= 3}>Zoom +</Button>
            <Button onClick={onZoomReset} disabled={zoom === 1}>Reset</Button>
          </ButtonGroup>
          <Typography variant="body2" color="text.secondary" sx={{ ml: 'auto' }}>Zoom: {(zoom * 100).toFixed(0)}%</Typography>
        </Box>
      </Stack>
    </Paper>
  );
}
