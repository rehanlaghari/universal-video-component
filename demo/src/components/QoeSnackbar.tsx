import React from 'react';
import { Box, Paper, Snackbar, Typography, Button, Badge } from '@mui/material';

type Props = { bucket?: any | null };

export function QoeSnackbar({ bucket }: Props) {
  const fmtMs = (n?: number) => (typeof n === 'number' ? `${Math.round(n)} ms` : '—');
  const fmtS = (n?: number) => (typeof n === 'number' ? `${n.toFixed(1)} s` : '—');
  const fmtPct = (n?: number) => (typeof n === 'number' ? `${(n * 100).toFixed(2)}%` : '—');
  const [page, setPage] = React.useState(0);

  const pages: Array<Array<{ label: string; value: string }>> = React.useMemo(() => {
    const b = bucket || {} as any;
    const all = [
      { label: 'Watch', value: fmtS(b.watch_time_s) },
      { label: 'Rebuffer', value: fmtMs(b.rebuffer_ms) },
      { label: 'Rebuf Count', value: String(b.rebuffer_count ?? 0) },
      { label: 'Drops', value: String(b.dropped_frames ?? 0) },
      { label: 'Errors', value: String(b.num_of_errors ?? 0) },
      { label: 'Sessions', value: String(b.num_of_sessions ?? 0) },
      { label: 'Buffer/Session', value: fmtMs(b.buffer_time_ms_per_session) },
      { label: 'FPS>20 ms', value: fmtMs(b.fps_ms_gt20) },
      { label: 'FPS15-20 ms', value: fmtMs(b.fps_ms_15_20) },
      { label: 'FPS10-15 ms', value: fmtMs(b.fps_ms_10_15) },
    ];
    const chunked: Array<Array<{ label: string; value: string }>> = [];
    for (let i = 0; i < all.length; i += 4) chunked.push(all.slice(i, i + 4));
    return chunked.length ? chunked : [all.slice(0, 4)];
  }, [bucket]);
  const totalPages = pages.length;
  const cur = pages[Math.max(0, Math.min(page, totalPages - 1))] || [];

  return (
    <Snackbar
      open={true}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      sx={{ position: 'absolute', right: 12, bottom: 12, pointerEvents: 'none' }}
    >
      <Paper
        elevation={6}
        sx={{
          px: 1.25,
          py: 1,
          bgcolor: 'rgba(0,0,0,0.75)',
          color: '#fff',
          border: '1px solid rgba(255,255,255,0.2)',
          pointerEvents: 'auto',
          minWidth: 200,
          height: 140, // fixed height to fit 4 items consistently
        }}
      >
        <Box
          sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: totalPages > 1 ? 'pointer' : 'default' }}
          role="button"
          tabIndex={0}
          aria-label="QoE pagination"
          title={totalPages > 1 ? 'Next page' : undefined}
          onClick={() => { if (totalPages > 1) setPage((p) => (p + 1) % Math.max(1, totalPages)); }}
          onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && totalPages > 1) { e.preventDefault(); setPage((p) => (p + 1) % Math.max(1, totalPages)); } }}
        >
          <Typography variant="caption" sx={{ opacity: 0.9, letterSpacing: 0.3 }}>QoE (bucket)</Typography>
          <Badge
            color="secondary"
            badgeContent={`${page + 1}/${Math.max(1, totalPages)}`}
            overlap="circular"
            onClick={() => setPage((p) => (p + 1) % Math.max(1, totalPages))}
            sx={{
              cursor: totalPages > 1 ? 'pointer' : 'default',
              // Center the badge vertically relative to the header row
              '& .MuiBadge-badge': {
                top: '50%',
                right: -4,
                transform: 'translate(0, -50%)',
              },
            }}
            aria-label="QoE pagination"
            title="Next page"
          >
            {/* Invisible anchor for the badge; clicking the badge triggers onClick */}
            <Box sx={{ width: 40, height: 28 }} />
          </Badge>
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
