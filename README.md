# Universal Video Component (TypeScript)

Minimal, typed video player abstractions with a consistent API. Provides a base class and two simple HTML5-video implementations.

Package: `@ct/universal-video-component-asia`

## Install

```bash
npm install @ct/universal-video-component-asia
```

## Quick Start (Browser/DOM)

```ts
import { NanoStreamPlayer } from '@ct/universal-video-component-asia';

// An existing container element for rendering the <video>
const container = document.getElementById('player') as HTMLDivElement;

// Create the player and initialize with an action + source URL (or JSON string { src })
const player = new NanoStreamPlayer(container);
await player.initPlayer('play', 'https://example.com/video.mp4');

// Optional: set a new source and control playback
await player.setVid('https://example.com/another.mp4');
await player.play();
// player.pause();
// await player.stop();

// Cleanup when done
await player.destroyAll();
```

You can also use `ByteplusPlayer` the same way. `BaseVideoPlayer` provides the core event and state handling used by both.

## API (Essentials)

- `initPlayer(action: string, sourceConfig: string)`: initialize the player. `sourceConfig` may be a URL string or a JSON string containing `{ src: string }`.
- `play()`, `pause()`, `stop()`: basic playback controls.
- `setVid(vid: string)`: update the current media source.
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
