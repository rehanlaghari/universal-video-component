import { Button, ButtonGroup, Divider, FormControl, InputLabel, MenuItem, Paper, Select, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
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
  destroy,
  hasPlayer,
  zoom,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  firstFrameDescription,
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
  destroy: () => void;
  hasPlayer: boolean;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  firstFrameDescription: string;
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
      </Stack>

      <Divider />

      <Stack spacing={2}>
        <Typography variant="subtitle1" color="text.secondary">
          Playback Controls
        </Typography>
        <ButtonGroup orientation="vertical" fullWidth disableElevation>
          <Button variant="contained" onClick={init} disabled={!vid}>
            Init Player
          </Button>
          <Button variant="outlined" onClick={play} disabled={!hasPlayer}>
            Play
          </Button>
          <Button variant="outlined" onClick={pause} disabled={!hasPlayer}>
            Pause
          </Button>
          <Button variant="outlined" onClick={stop} disabled={!hasPlayer}>
            Stop
          </Button>
          <Button variant="outlined" color="secondary" onClick={destroy} disabled={!hasPlayer}>
            Destroy
          </Button>
        </ButtonGroup>
        <ButtonGroup variant="outlined" size="small">
          <Button onClick={onZoomOut} disabled={!hasPlayer || zoom <= 0.5}>
            Zoom -
          </Button>
          <Button onClick={onZoomIn} disabled={!hasPlayer || zoom >= 3}>
            Zoom +
          </Button>
          <Button onClick={onZoomReset} disabled={zoom === 1}>
            Reset
          </Button>
        </ButtonGroup>
        <Typography variant="body2" color="text.secondary">
          Zoom level: {(zoom * 100).toFixed(0)}%
        </Typography>
        <Typography variant="body2" color="text.secondary">
          First frame latency: {firstFrameDescription}
        </Typography>
      </Stack>
    </Paper>
  );
}

