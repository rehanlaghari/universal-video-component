# Universal Video Component (TypeScript)

Universal facade over multiple video engines (NanoStream, BytePlus, THEOplayer) with a consistent, typed API and minimal UI responsibilities.

Package: `@ct/universal-video-component-asia`

## Install

```bash
npm install @ct/universal-video-component-asia
```

## Quick Start (Browser)

```ts
import { UniversalStreamPlayer } from '@ct/universal-video-component-asia';
import type { StreamEntry, StreamConfig } from '@ct/universal-video-component-asia';

const container = document.getElementById('player') as HTMLDivElement;

// Optional: players config allows overriding SDK locations (see below)
const playersCfg: StreamConfig['players'] = {
  nanoPlayer: { script: '/js/nanoplayer.5.min.js' },
  theoPlayer: { license: '...', libraryLocation: '/js/theoplayer/' }
};

// Initialize with a StreamEntry
const entry: StreamEntry = { engine: 'theo', streamId: 'https://example.com/video.m3u8' } as any;

const player = new UniversalStreamPlayer(container, playersCfg);
player.setPlayerCallbackEvents((ev) => {
  if (ev.kind === 'status') {
    console.log('status:', ev.status);
  } else if (ev.kind === 'telemetry' && ev.type === 'perf:first-frame') {
    console.log('first frame result:', ev.data);
  }
});

await player.initPlayer(entry);
await player.play();

// Cleanup when done
await player.destroyAll();
```

## Events: Status vs Telemetry

The facade emits typed `PlayerEvent`s via `setPlayerCallbackEvents(fn)`:

- Status events: `{ kind: 'status', status: 'idle'|'initializing'|'ready'|'playing'|'paused'|'stopped'|'destroyed'|'error:…', detail? }`
- Telemetry events: e.g. `{ kind: 'telemetry', type: 'perf:first-frame', data }`
- Error events: `{ kind: 'error', code, message, cause? }`

First‑frame latency is measured on `play()` and emitted as telemetry with `type: 'perf:first-frame'` and `data` containing `{ status: 'success'|'timeout'|'error'|'cancelled', ... }`. You can also read `getLastFirstFrameMs()` from the `UniversalStreamPlayer`.

## API (Essentials)

- `initPlayer(source: StreamEntry)`: initialize the player for a stream entry.
- `play()`, `pause()`, `stop()`: basic playback controls.
- `setMuted(flag: boolean)`, `getMuted()`: control/read mute state.
- `setVolume(value: number)`, `getVolume()`: control/read volume (0–1).
- `selectStream(index: any)`, `setResolution(index: any)`: no-ops by default; surfaced for future use/app logic.
- `setPlayerCallbackEvents(fn: (ev: PlayerEvent) => void)`: subscribe to status, telemetry, and error events.
- `setPlayerListeners(listener: IVideoPlayerListener)`: register a typed listener; returns an unsubscribe function.
- `zoomIn(adjust)`, `zoomOut(adjust)`, `resetZoom()`: simple zoom helpers.
- `destroyAll()`: tear down and release resources.

UI hooks:

- `getContainer()`: root div hosting the engine DOM.
- `getOverlayRoot()`: overlay layer for your own HUD.
- `setPreviewImage(url: string | null)`: show/hide a preview image overlay.
- `setSpinner(spinnerEl: HTMLDivElement | null)`: provide your own spinner element; the player attaches it but does not auto‑show/hide it.
- `getSpinner()`: retrieve the spinner element (external or default) currently managed.

Notes:
- `setVid` has been removed. To change media, call `initPlayer` with a new `StreamEntry` (the facade will switch engine or reconfigure as needed).
- The Nano adapter forces `autoplay: false` during `initPlayer`, and vendor play/spinner overlays are suppressed so your app controls the UX.

## SDK Locations & Config

You can override engine SDK paths via `players` config (passed to `UniversalStreamPlayer` or included in a full `StreamConfig`):

```ts
const playersCfg = {
  nanoPlayer: { script: '/js/nanoplayer.5.min.js' },
  theoPlayer: { license: '...', libraryLocation: '/js/theoplayer/' },
};
```

The demo is configured to serve assets from the repo `public/` folder. If you run the demo dev server, ensure the theoplayer and nanoplayer assets exist under `public/js/...`.

## Exports

- `UniversalStreamPlayer`
- `BaseVideoPlayer`
- `interfaces` (TypeScript types)

Engine adapters (Nano, BytePlus, THEOplayer) are internal and not exported directly.

## Build (maintainers)

- `npm run dist` — emit `dist/` outputs (CJS, ESM, types)

## Overlaying UI on the video

Use `getOverlayRoot()` to add your own HUD or spinner. Example spinner element:

```ts
const spinner = document.createElement('div');
spinner.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:44px;height:44px;border:4px solid rgba(255,255,255,0.35);border-top-color:#fff;border-radius:50%;animation:uvc-spin 0.8s linear infinite;pointer-events:none;';
player.setSpinner(spinner);
```

In mobile layouts you can stretch the player to full viewport width and stack control panels on top of the stream. The development sandbox demonstrates this approach.

Overlay suppression

- The component centrally suppresses vendor overlays (e.g., center play buttons, loading spinners, masks, and common error toasts) inside the player container. This is applied by BaseVideoPlayer and works for NanoStream, BytePlus (xgplayer/veplayer), and THEOplayer.
- You control the UX: provide your own preview image via `setPreviewImage(url)` and your own spinner element via `setSpinner(el)`, and toggle visibility with `showSpinner()` / `hideSpinner()`.
- If you need to opt out for debugging, remove the helper class `uvc-hide-vendor-overlays` from the container and/or stop calling `setUnmuteOverlay` (which ensures overlay root creation and enables suppression).

## Migration Notes

- Events: `setPlayerCallbackEvents((type, payload) => ...)` has changed to `setPlayerCallbackEvents((ev: PlayerEvent) => ...)` with typed `status`/`telemetry`.
- Removed `setVid(vid)`. Use `initPlayer(newEntry)` to switch sources/engines.
- Spinner: pass a custom element via `setSpinner(el)`; the component no longer auto‑creates or auto‑shows one.
