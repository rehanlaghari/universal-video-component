import { Box, Chip } from '@mui/material';
import React from 'react';

type StatusTone = 'default' | 'success' | 'error' | 'warning' | 'info';

export function StatusChips({
  show,
  status,
  statusTone,
  firstFrameLabel,
  firstFrameColor,
  fps,
}: {
  show: boolean;
  status: string;
  statusTone: StatusTone;
  firstFrameLabel: string;
  firstFrameColor: StatusTone;
  fps?: number;
}) {
  if (!show) return null;
  const baseSx = { fontWeight: 500, pointerEvents: 'auto', opacity: 0.8 } as const;
  const disabledSx = { backgroundColor: 'rgba(0,0,0,0.6)', color: '#fff' } as const;
  const statusIsDefault = statusTone === 'default';
  const ffIsDefault = firstFrameColor === 'default';
  return (
    <Box sx={{ position: 'absolute', top: 8, right: 8, display: 'flex', gap: 1, pointerEvents: 'none' }}>
      <Chip
        size="small"
        label={`Status: ${status}`}
        color={statusIsDefault ? 'default' : statusTone}
        variant="filled"
        sx={{ ...baseSx, ...(statusIsDefault ? disabledSx : {}) }}
      />
      <Chip
        size="small"
        label={`1st Frame: ${firstFrameLabel}`}
        color={ffIsDefault ? 'default' : firstFrameColor}
        variant="filled"
        sx={{ ...baseSx, ...(ffIsDefault ? disabledSx : {}) }}
      />
      <Chip
        size="small"
        label={`FPS: ${typeof fps === 'number' && Number.isFinite(fps) ? fps : 'N/A'}`}
        color="default"
        variant="filled"
        sx={{ ...baseSx, ...disabledSx }}
      />
    </Box>
  );
}
