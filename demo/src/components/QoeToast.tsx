import React from 'react';
import { Box, Typography } from '@mui/material';

type Props = {
  data: any | null;
};

export function QoeToast({ data }: Props) {
  if (!data) return null;
  const join = data.join_time_ms;
  const watch = data.watch_time_s;
  const stalls = data.stall_count;
  const stallMs = data.stall_time_ms;
  const rebuf = data.rebuffer_ratio;

  const fmtMs = (n?: number) => (typeof n === 'number' ? `${Math.round(n)} ms` : '—');
  const fmtS = (n?: number) => (typeof n === 'number' ? `${n.toFixed(1)} s` : '—');
  const fmtPct = (n?: number) => (typeof n === 'number' ? `${(n * 100).toFixed(2)}%` : '—');

  return (
    <Box
      sx={{
        position: 'absolute',
        right: 12,
        bottom: 12,
        bgcolor: 'rgba(0,0,0,0.55)',
        color: '#fff',
        px: 1.5,
        py: 1,
        borderRadius: 1,
        minWidth: 220,
        pointerEvents: 'none',
        boxShadow: 3,
        border: '1px solid rgba(255,255,255,0.2)'
      }}
    >
      <Typography variant="caption" sx={{ opacity: 0.9, letterSpacing: 0.3 }}>QoE</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr auto', columnGap: 1, rowGap: 0.5, mt: 0.5 }}>
        <Typography variant="caption" sx={{ opacity: 0.85 }}>Join</Typography>
        <Typography variant="caption" sx={{ fontWeight: 600 }}>{fmtMs(join)}</Typography>

        <Typography variant="caption" sx={{ opacity: 0.85 }}>Watch</Typography>
        <Typography variant="caption" sx={{ fontWeight: 600 }}>{fmtS(watch)}</Typography>

        <Typography variant="caption" sx={{ opacity: 0.85 }}>Stalls</Typography>
        <Typography variant="caption" sx={{ fontWeight: 600 }}>{stalls ?? 0}</Typography>

        <Typography variant="caption" sx={{ opacity: 0.85 }}>Stall Time</Typography>
        <Typography variant="caption" sx={{ fontWeight: 600 }}>{fmtMs(stallMs)}</Typography>

        <Typography variant="caption" sx={{ opacity: 0.85 }}>Rebuffer</Typography>
        <Typography variant="caption" sx={{ fontWeight: 600 }}>{fmtPct(rebuf)}</Typography>
      </Box>
    </Box>
  );
}

