import React from 'react';
import { Box, Paper, Snackbar, Typography } from '@mui/material';

type Props = { data: any | null };

export function QoeSnackbar({ data }: Props) {
  if (!data) return null;
  const fmtMs = (n?: number) => (typeof n === 'number' ? `${Math.round(n)} ms` : '—');
  const fmtS = (n?: number) => (typeof n === 'number' ? `${n.toFixed(1)} s` : '—');
  const fmtPct = (n?: number) => (typeof n === 'number' ? `${(n * 100).toFixed(2)}%` : '—');

  return (
    <Snackbar
      open={!!data}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      // Make it relative to the video container instead of viewport
      sx={{ position: 'absolute', right: 12, bottom: 12 }}
    >
      <Paper elevation={6} sx={{ px: 1.5, py: 1, bgcolor: 'rgba(0,0,0,0.75)', color: '#fff', border: '1px solid rgba(255,255,255,0.2)' }}>
        <Typography variant="caption" sx={{ opacity: 0.9, letterSpacing: 0.3 }}>QoE</Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr auto', columnGap: 1, rowGap: 0.5, mt: 0.5 }}>
          <Typography variant="caption" sx={{ opacity: 0.85 }}>Join</Typography>
          <Typography variant="caption" sx={{ fontWeight: 600 }}>{fmtMs(data.join_time_ms)}</Typography>

          <Typography variant="caption" sx={{ opacity: 0.85 }}>Watch</Typography>
          <Typography variant="caption" sx={{ fontWeight: 600 }}>{fmtS(data.watch_time_s)}</Typography>

          <Typography variant="caption" sx={{ opacity: 0.85 }}>Stalls</Typography>
          <Typography variant="caption" sx={{ fontWeight: 600 }}>{data.stall_count ?? 0}</Typography>

          <Typography variant="caption" sx={{ opacity: 0.85 }}>Stall Time</Typography>
          <Typography variant="caption" sx={{ fontWeight: 600 }}>{fmtMs(data.stall_time_ms)}</Typography>

          <Typography variant="caption" sx={{ opacity: 0.85 }}>Rebuffer</Typography>
          <Typography variant="caption" sx={{ fontWeight: 600 }}>{fmtPct(data.rebuffer_ratio)}</Typography>
        </Box>
      </Paper>
    </Snackbar>
  );
}

