# Universal Video Component (TypeScript)

Minimal, typed video player abstractions with a consistent API. Provides a base class and two simple HTML5-video implementations.

Package: `@ct/universal-video-component-asia`

## Install

```bash
npm install @ct/universal-video-component-asia
```

## Quick Start (Browser/DOM)

```ts
import { UniversalStreamPlayer } from '@ct/universal-video-component-asia';

// An existing container element for rendering the <video>
const container = document.getElementById('player') as HTMLDivElement;

// Create the player and initialize with a source URL (or JSON string { src })
const player = new UniversalStreamPlayer(container);
await player.initPlayer({
  streamId: 'https://example.com/video.m3u8',
  engine: 'theo',
});

// Optional: set a new source and control playback
// To switch streams, you can re-init with a new StreamConfig or call setVid(url) if supported by the player implementation.
await player.setVid('https://example.com/another.mp4');
await player.play();
// player.pause();
// await player.stop();

// Cleanup when done
await player.destroyAll();
```

You can also use `NanoStreamPlayer` and `ByteplusPlayer` directly if needed. `BaseVideoPlayer` provides the core event and state handling used by all.

## Performance Events

The `UniversalStreamPlayer` measures First-Frame Latency (FFL) when `play()` is called and emits a `perf:first-frame` event through `setPlayerCallbackEvents`.

Event signature:

- type: `"perf:first-frame"`
- payload:
  - `{ status: 'success', elapsed: number }` when the first frame is rendered, where `elapsed` is milliseconds since `play()`
  - `{ status: 'timeout' }`, `{ status: 'error', message: string }`, or `{ status: 'cancelled' }` otherwise

There is also a typed getter `getLastFirstFrameMs(): number | null` on `UniversalStreamPlayer`.

Example instrumentation:

```ts
const player = new UniversalStreamPlayer(container, playersConfig);
player.setPlayerCallbackEvents((type, payload) => {
  if (type === 'perf:first-frame') {
    if (payload.status === 'success') {
      console.log('First frame in', payload.elapsed, 'ms');
    } else {
      console.warn('First frame measurement:', payload.status);
    }
  }
});

await player.initPlayer(streamEntry);
await player.play();

// Later, you can also read the last value
console.log('Last FFL:', player.getLastFirstFrameMs());
```

## API (Essentials)

- `initPlayer(action: string, sourceConfig: string)`: initialize the player. `sourceConfig` may be a URL string or a JSON string containing `{ src: string }`.
- `play()`, `pause()`, `stop()`: basic playback controls.
- `setVid(vid: string)`: update the current media source (base class does not track vid internally).
- `setMuted(flag: boolean)`, `getMuted()`: control/read mute state.
- `setVolume(value: number)`, `getVolume()`: control/read volume (0–1).
- `selectStream(index: any)`, `setResolution(index: any)`: no-op in the HTML5 baseline, emits events for app logic.
- `setPlayerCallbackEvents(fn: (type: string, payload: unknown) => void)`: subscribe to internal events.
- `setPlayerListeners(listener: IVideoPlayerListener)`: register a typed listener; returns an unsubscribe function.
- `zoomIn(adjust: number)`, `zoomOut(adjust: number)`, `resetZoom()`: simple zoom state helpers.
- `destroyAll()`: remove listeners, release resources, and reset state.

Type definitions are included; see `src/interfaces.ts` for full details.

## Exports

- `BaseVideoPlayer`
- `NanoStreamPlayer`
- `ByteplusPlayer`
- `interfaces` (TypeScript types)

## Build (maintainers)

- `npm run dist` — emit `dist/` outputs (CJS, ESM, types)

## Overlaying UI on the video

Each player exposes two helpers for layout integrations:

- `getContainer()` returns the root `<div>` that wraps the video element.
- `getOverlayRoot()` returns the absolutely positioned overlay layer used by the preview image/spinner. You can append your own HUD widgets here (set `pointer-events: auto` on interactive elements).

In mobile layouts you can stretch the player to the full viewport width and stack control panels on top of the stream. The development sandbox (`npm run dev`) illustrates this: enable the “Mobile preview” toggle to see a mock scoreboard rendered above the video while the main UI remains accessible below. Use the same approach inside your game page to render betting panels, timers, or chat bubbles over the video surface.
