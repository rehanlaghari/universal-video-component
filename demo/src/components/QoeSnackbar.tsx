import React from 'react';
import { Box, Paper, Snackbar, Typography } from '@mui/material';

type Props = { bucket?: any | null };

export function QoeSnackbar({ bucket }: Props) {
  if (!bucket) return null;
  const fmtMs = (n?: number) => (typeof n === 'number' ? `${Math.round(n)} ms` : '—');
  const fmtS = (n?: number) => (typeof n === 'number' ? `${n.toFixed(1)} s` : '—');
  const fmtPct = (n?: number) => (typeof n === 'number' ? `${(n * 100).toFixed(2)}%` : '—');

  return (
    <Snackbar
      open={!!bucket}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      // Make it relative to the video container instead of viewport
      sx={{ position: 'absolute', right: 12, bottom: 12, pointerEvents: 'none' }}
    >
      <Paper elevation={6} sx={{ px: 1.5, py: 1, bgcolor: 'rgba(0,0,0,0.75)', color: '#fff', border: '1px solid rgba(255,255,255,0.2)', pointerEvents: 'none' }}>
        <Typography variant="caption" sx={{ opacity: 0.9, letterSpacing: 0.3 }}>QoE (bucket)</Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr auto', columnGap: 1, rowGap: 0.5, mt: 0.5 }}>
          <Typography variant="caption" sx={{ opacity: 0.85 }}>Watch</Typography>
          <Typography variant="caption" sx={{ fontWeight: 600 }}>{fmtS(bucket.watch_time_s)}</Typography>

          <Typography variant="caption" sx={{ opacity: 0.85 }}>Rebuffer</Typography>
          <Typography variant="caption" sx={{ fontWeight: 600 }}>{fmtMs(bucket.rebuffer_ms)}</Typography>

          <Typography variant="caption" sx={{ opacity: 0.85 }}>Rebuf Count</Typography>
          <Typography variant="caption" sx={{ fontWeight: 600 }}>{bucket.rebuffer_count ?? 0}</Typography>

          <Typography variant="caption" sx={{ opacity: 0.85 }}>Drops</Typography>
          <Typography variant="caption" sx={{ fontWeight: 600 }}>{bucket.dropped_frames ?? 0}</Typography>

          <Typography variant="caption" sx={{ opacity: 0.85 }}>Errors</Typography>
          <Typography variant="caption" sx={{ fontWeight: 600 }}>{bucket.num_of_errors ?? 0}</Typography>

          <Typography variant="caption" sx={{ opacity: 0.85 }}>Sessions</Typography>
          <Typography variant="caption" sx={{ fontWeight: 600 }}>{bucket.num_of_sessions ?? 0}</Typography>

          <Typography variant="caption" sx={{ opacity: 0.85 }}>Buffer/Session</Typography>
          <Typography variant="caption" sx={{ fontWeight: 600 }}>{fmtMs(bucket.buffer_time_ms_per_session)}</Typography>
        </Box>
      </Paper>
    </Snackbar>
  );
}
