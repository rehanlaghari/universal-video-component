import React from 'react';
import { Box, Paper, Snackbar, Typography, Button } from '@mui/material';

type Props = { bucket?: any | null };

export function QoeSnackbar({ bucket }: Props) {
  const fmtMs = (n?: number) => (typeof n === 'number' ? `${Math.round(n)} ms` : '—');
  const fmtS = (n?: number) => (typeof n === 'number' ? `${n.toFixed(1)} s` : '—');
  const fmtPct = (n?: number) => (typeof n === 'number' ? `${(n * 100).toFixed(2)}%` : '—');
  const [page, setPage] = React.useState(0);

  const pages: Array<Array<{ label: string; value: string }>> = React.useMemo(() => {
    const b = bucket || {} as any;
    const p1 = [
      { label: 'Watch', value: fmtS(b.watch_time_s) },
      { label: 'Rebuffer', value: fmtMs(b.rebuffer_ms) },
      { label: 'Rebuf Count', value: String(b.rebuffer_count ?? 0) },
      { label: 'Drops', value: String(b.dropped_frames ?? 0) },
      { label: 'Errors', value: String(b.num_of_errors ?? 0) },
    ];
    const p2 = [
      { label: 'Sessions', value: String(b.num_of_sessions ?? 0) },
      { label: 'Buffer/Session', value: fmtMs(b.buffer_time_ms_per_session) },
      { label: 'FPS>20 ms', value: fmtMs(b.fps_ms_gt20) },
      { label: 'FPS15-20 ms', value: fmtMs(b.fps_ms_15_20) },
      { label: 'FPS10-15 ms', value: fmtMs(b.fps_ms_10_15) },
    ];
    return [p1, p2];
  }, [bucket]);
  const totalPages = pages.length;
  const cur = pages[Math.max(0, Math.min(page, totalPages - 1))] || [];

  return (
    <Snackbar
      open={true}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      sx={{ position: 'absolute', right: 12, bottom: 12, pointerEvents: 'none' }}
    >
      <Paper elevation={6} sx={{ px: 1.25, py: 1, bgcolor: 'rgba(0,0,0,0.75)', color: '#fff', border: '1px solid rgba(255,255,255,0.2)', pointerEvents: 'none' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="caption" sx={{ opacity: 0.9, letterSpacing: 0.3 }}>QoE (bucket)</Typography>
          <Button size="small" variant="text" onClick={() => setPage((p) => (p + 1) % totalPages)} sx={{ color: '#fff', minWidth: 0, px: 1, py: 0, pointerEvents: 'none' }} disabled>
            {page + 1}/{totalPages}
          </Button>
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr auto', columnGap: 1, rowGap: 0.5, mt: 0.5 }}>
          {cur.map((item) => (
            <React.Fragment key={item.label}>
              <Typography variant="caption" sx={{ opacity: 0.85 }}>{item.label}</Typography>
              <Typography variant="caption" sx={{ fontWeight: 600 }}>{item.value}</Typography>
            </React.Fragment>
          ))}
        </Box>
      </Paper>
    </Snackbar>
  );
}
