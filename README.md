# Universal Video Component (React, TypeScript)

Unified video playback across multiple player engines with a consistent API and sensible fallbacks for desktop and mobile browsers.

Package name: `@ct/universal-video-component-asia`

## Features

- Multiple engines: JessibucaPro, Mpegts (flv.js), NanoPlayer (H5Live), JSMpeg, BytePlus VePlayer
- Auto/fallback selection by device/browser with optional forced engine override
- Multi-line sources with manual switching and automatic retry/fallback
- Visibility-aware playback: auto-pause on tab hidden, resume on visible
- Audio controls: mute/unmute, volume, audio resume handling on mobile/iOS
- Live signal stats: average bitrate (KB/s) and signal strength (0–3)
- Event-driven: unified events for loading, play, pause, errors, mute/volume changes, line switch, etc.

## Install

```bash
npm install @ct/universal-video-component-asia
```

Peer environment expectations:
- The component loads some player binaries dynamically. You must host the expected files under a public base path and pass that path into the player constructor (see Setup). BytePlus VePlayer is loaded from CDN.

### Required public assets
Place the following under `<PUBLIC_PATH>/js/` in your app:

- `NanoPlayer.min.js` (NanoPlayer)
- `mpegts.min.js` (flv.js/mpegts)
- `jsmpeg.min.js` (JSMpeg)
- `jessibuca-pro.min.js` (JessibucaPro)
- Jessibuca decoder files referenced by the player:
  - `decoder-pro.js`
  - related WASM/JS decoder artifacts present in `public/js` of this repo (e.g. `decoder-pro.wasm`, `decoder-pro-simd.wasm`, etc.)

BytePlus VePlayer is loaded from the official CDN and its stylesheet is injected automatically on supported mobile browsers.

## Stream Config

The component uses an adapter to normalize your stream configuration. See `src/assets/stream_config_sample.json` and the TypeScript shape in `src/lib/utils/StreamConfigPayloadInterface.ts`.

Minimal example shape:

```ts
type StreamConfigPayload = {
  useNano: boolean;
  nanoPlayer: {
    rtmpUrl: string;
    h5liveServer: { websocket: string; hls: string; progressive: string };
    options: { adaption: { rule: string } };
  };
  stream: Array<{
    vid: string;
    line: Array<{
      // flv (mpegts/jessibuca/byteplus)
      flash: string; // e.g. https://example/flv/{resolution}/live.flv
      // optional TS-over-WS (JSMpeg)
      ws?: string;   // e.g. wss://example/ws/{resolution}
      // optional NanoPlayer keys
      nano?: Array<{ key: string }>
    }>;
  }>;
};
```

Adapter helpers (from `StreamConfigAdapter`):
- `getFlvEntries(vid, resolution?)`
- `getTsEntries(vid, resolution?)`
- `getNanoConfig(vid)` / `getNanoEntries(vid)`

## Usage (React)

```tsx
import { useEffect, useRef } from 'react';
import UniversalPlayer, { StreamConfigAdapter } from '@ct/universal-video-component-asia';
import type { PlayerType } from '@ct/universal-video-component-asia';

// Provide your stream config (see section above)
import streamsJson from './streams.json';

export default function Demo() {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<UniversalPlayer | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const adapter = new StreamConfigAdapter(streamsJson);
    // publicPath must end with a trailing slash and contain /js/* assets listed above
    const publicPath = '/';
    const forceEngine: PlayerType = 'none'; // 'none' lets the lib choose by browser

    const player = new UniversalPlayer(publicPath, containerRef.current, adapter, forceEngine);
    playerRef.current = player;

    // optional: preset audio state before first play
    player.setMuted(true);
    player.setVolume(1);

    // choose a stream by vid, then play
    player.setVid('YOUR_VID').then(() => player.play());

    return () => player.destory(); // note: method name is destory
  }, []);

  return <div ref={containerRef} style={{ width: 480, height: 270 }} />;
}
```

### Forcing a specific engine

Pass a `PlayerType` as the 4th constructor argument:

```ts
type PlayerType = 'nano' | 'mpegts' | 'jsmpeg' | 'jessibuca' | 'byteplus' | 'none';
```

`'none'` enables automatic selection based on device and browser.

## API

Class: `UniversalPlayer(publicPath: string, container: HTMLDivElement, adapter: StreamConfigAdapter, force?: PlayerType)`

- `emitter()` → `EventEmitter` compatible emitter for subscribing to `VideoEvents`
- `setVid(vid: string)` → `Promise<void>`: bind current video id and prepare sources
- `getVid()` → `string | undefined`
- `getLineIndex()` / `getLineTotal()` → current line index and total count
- `switchLine(index: number)` → `Promise<void>`: switch to another source line
- `play()` → `Promise<void>`: plays and resolves when playback confirmed
- `pause()` → `void`
- `destory()` → `void` (destroy and cleanup)
- Audio control: `getMuted()`, `setMuted(boolean)`, `getVolume()`, `setVolume(number)`
- `getOriginalPlayer()` → underlying engine instance (engine-specific)

### Events (`VideoEvents`)

- `Loading`: engine is loading/buffering
- `Play`: playback started/resumed
- `Pause`: playback paused
- `Error`: engine error (payload engine-specific)
- `MutedChange`: boolean
- `VolumeChange`: number (0–1)
- `SignalStrengthUpdate`: `{ signalStrength: 0|1|2|3, avgSpeed: number /* KB/s */ }`
- `SwitchLine`: number (line index)
- `AudioResume`: iOS/UC/QQ resume handling triggered
- `UC_BROWSER_PLAY`: indicates a user gesture may be required (e.g. UC Browser)

## Engine Selection & Browser Notes

By default, the component selects an engine based on device and browser characteristics:

- iOS devices: JessibucaPro
- Android UC/QQ/MiUI: BytePlus VePlayer (with canvas fallback flag)
- Android Chrome: Mpegts
- Desktop: JessibucaPro by default (or Nano when `useNano` is true)

You can always override this via the `force` constructor parameter.

## Utility: ZoomComponent

An optional `ZoomComponent` is exported to render a scaled container for the player surface. Usage:

```tsx
import { ZoomComponent } from '@ct/universal-video-component-asia';

<ZoomComponent ref={yourRef} scale={1.25} />
```

## Local Development

This repo includes test routes demonstrating integrations.

Scripts:

- `npm run dev` — start Vite dev server
- `npm run build` — type-check and Vite build
- `npm run preview` — preview build output
- `npm run dist` — emit library `dist/*` (types + css)

Open `src/routes/test/*` for examples like `UniversalPlayerTest.tsx`.

## Notes & Tips

- Ensure your `publicPath` argument points to a path that contains a `js/` directory with the required assets.
- For JessibucaPro, make sure decoder files are reachable by the path in `JessibucaPlayer` (`decoder-pro.js` and related WASM files).
- Autoplay policies may require you to start muted or after a user gesture on some browsers; subscribe to `UC_BROWSER_PLAY` to prompt users if needed.
- The `destory` method name is intentionally kept for backward compatibility.
