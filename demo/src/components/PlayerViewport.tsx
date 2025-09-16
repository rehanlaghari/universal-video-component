import React, { ReactNode } from 'react';
import { Box } from '@mui/material';

export function PlayerViewport({
  containerRef,
  mobile,
  zoom,
  overlayTopRight,
  overlayBottom,
}: {
  containerRef: React.RefObject<HTMLDivElement>;
  mobile: boolean;
  zoom: number;
  overlayTopRight?: ReactNode;
  overlayBottom?: ReactNode;
}) {
  return (
    <Box
      sx={{
        position: 'relative',
        width: '100%',
        maxWidth: mobile ? '100%' : 960,
        aspectRatio: '16 / 9',
        backgroundColor: 'common.black',
        borderRadius: mobile ? 0 : 2,
        overflow: 'hidden',
        boxShadow: 0,
        transform: 'none',
        transformOrigin: 'top center',
      }}
    >
      <Box sx={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            transform: `scale(${zoom})`,
            transformOrigin: 'center center',
            transition: 'transform 0.3s ease-in-out',
            width: '100%',
            height: '100%',
          }}
        >
          <Box id="player" ref={containerRef} sx={{ position: 'absolute', inset: 0 }} />
        </Box>
      </Box>
      {overlayTopRight}
      {overlayBottom}
    </Box>
  );
}

