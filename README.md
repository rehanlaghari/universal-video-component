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

// The constructor accepts the PlayersConfig shape directly from StreamConfig
// so you can pass the exact `players` node from your loaded config.
const playersCfg: PlayersConfig = {
  nanoPlayer: { script: '/js/nanoplayer.5.min.js' },
  theoPlayer: { license: '...', libraryLocation: '/js/theoplayer/' },
};

// Initialize with a StreamEntry
const entry: StreamEntry = { engine: 'theo', streamId: 'https://example.com/video.m3u8' } as any;

// Constructor: new UniversalStreamPlayer(container?: HTMLDivElement | null, players?: PlayersConfig, options?: UniversalPlayerOptions)
// Optional `options` let you control the default unmute overlay and initial mute state.
const player = new UniversalStreamPlayer(container, playersCfg, {
  unmuteOverlay: { label: 'Tap to unmute', subLabel: 'Autoplay policy', position: 'center' },
  startMuted: true,
});
const off = player.subscribe((ev) => {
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

The facade emits typed `PlayerEvent`s via `subscribe(fn)` and returns `off()` to unsubscribe:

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
- `subscribe(fn: (ev: PlayerEvent) => void): () => void`: subscribe to status, telemetry, and error events.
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
const playersCfg: PlayersConfig = {
  nanoPlayer: { script: '/js/nanoplayer.5.min.js' },
  theoPlayer: { license: '...', libraryLocation: '/js/theoplayer/' },
};

// Or pass the players config directly from a loaded StreamConfig JSON:
// const cfg: StreamConfig = await fetch('/path/to/stream_config.json').then(r => r.json());
// const player = new UniversalStreamPlayer(container, cfg.players);

### Obscured vendor assets and global alias mapping

This package resolves engine SDK files via alias keys (not vendor names). You can set them globally once and all instances will use them:

```html
<!-- Serve the generated aliases.js or set `window.UVC_ASSETS` yourself -->
<script defer src="/assets/p/aliases.js"></script>
```

```ts
import { UniversalStreamPlayer } from '@ct/universal-video-component-asia';

UniversalStreamPlayer.setGlobalAssets({
  theo: { script: '/assets/p/tp.<hash>.js' },
  byteplus: { script: '/assets/p/vp.<hash>.js', css: '/assets/p/vp.<hash>.css' },
  nano: { script: '/assets/p/np.<hash>.js' },
});
```

If no mapping is provided, the component falls back to obscured defaults under `/assets/p`.

### Facade options

You can pass an optional third argument to control unmute UX across all engines:

```ts
import type { UniversalPlayerOptions } from '@ct/universal-video-component-asia';

const opts: UniversalPlayerOptions = {
  // Provide overlay config or `false` to disable facade overlay setup
  unmuteOverlay: { label: 'Tap to unmute', position: 'center' },
  // Start muted so the overlay is visible until user action
  startMuted: true,
};

const player = new UniversalStreamPlayer(container, playersCfg, opts);
```
```

The demo is configured to serve assets from the repo `public/` folder. If you run the demo dev server, ensure the theoplayer and nanoplayer assets exist under `public/js/...`.

## Exports

- `UniversalStreamPlayer`
- `BaseVideoPlayer`
- `interfaces` (TypeScript types)

Engine adapters (Nano, BytePlus, THEOplayer) are internal and not exported directly.

## Build (maintainers)

- `npm run dist` — hash vendor assets and emit `dist/` outputs (CJS, ESM, types)

Asset hashing flow:

1. Place vendor bundles at `public/js` (e.g. `public/js/theoplayer/THEOplayer.chromeless.js`, `public/js/veplayer/index.min.{js,css}`, `public/js/nanoplayer.5.min.js`).
2. `npm run release:hash-assets` copies them to `public/assets/p` with generic names (tp.js, vp.js, vp.css, np.js), creates content‑hashed copies, and writes `manifest.json` + `aliases.js`.
3. `vite build` copies only `public/assets` (not `public/js`) into the build output.

At runtime, ensure `aliases.js` is included (or call `UniversalStreamPlayer.setGlobalAssets`) before creating players.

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

## Engine notes

- BytePlus (veplayer): the adapter enables software decode automatically for iOS, and for Android on UC/QQ browsers; hardware decode elsewhere.
- THEOplayer (chromeless): supply a license via `players.theoPlayer.license`. Source objects can use HLS/DASH or Millicast (WebRTC) as shown in the sample config.

## BytePlus FLV on iOS (Soft Decoding)

To play FLV on iPhone, VePlayer must use soft decoding and load its UMD plugins (`XGVideo` and `flv`). This library now:

- Forces stream type `flv` and enables soft decoding on iOS.
- Pins plugin URLs to self‑hosted paths to avoid CDN fetches.
- Computes plugin paths relative to the loaded vendor script so demos served from a subpath do not 404.

Implementation highlights:

- BytePlus config sets `pluginPublicPath` and `umdUrlMap` at runtime using the vendor script’s prefix: `src/internal/engines/ByteplusPlayer.ts:96`.
- Build script clones plugins into the non‑branded assets area: `scripts/hash-assets.mjs:62`.
- Demo build ensures plugin files are present before copying to dist: `demo/vite.config.ts:20`.

What gets served (examples):

- Vendor core: `…/assets/p/vp.js` and `…/assets/p/vp.css`.
- Plugins: `…/assets/p/veplayer/plugin/XGVideo.js` and `…/assets/p/veplayer/plugin/flv.js`.

Notes on VePlayer behavior:

- `umdUrlMap` is treated as a fallback by VePlayer; the primary base is `pluginPublicPath`. We set both to the same local location so the CDN is never used when local files exist.

## Demo build assets

The demo copies only files under `public/` into `demo/dist/`. We keep vendor originals hidden and ship only obscured assets (`/assets/p/**`).

- `npm run demo:build` will:
  - Ensure BytePlus plugins are staged under `public/assets/p/veplayer/plugin` (copied from `node_modules/@byteplus/veplayer/plugin` if needed).
  - Copy `public/assets/**` into `demo/dist/assets/**`.
  - Remove `demo/dist/js/**` to avoid exposing vendor originals.

Verification checklist:

- Network tab should show:
  - `…/assets/p/vp.js` and `…/assets/p/vp.css`
  - `…/assets/p/veplayer/plugin/XGVideo.js`
  - `…/assets/p/veplayer/plugin/flv.js`
- No requests to CDN domains (e.g., `bytepluscdn`, `volccdn`).

Troubleshooting:

- 404 on plugin JS
  - Run `npm run demo:build` (or `npm run release:hash-assets`) to stage plugins.
  - Ensure the page is serving `vp.js` from the same prefix as `assets/p`, since plugin paths are computed from the vendor script location: `src/internal/engines/ByteplusPlayer.ts:74`.
- CDN requests observed
  - Confirm `pluginPublicPath` is set (it is by default in our adapter). If you override assets, make sure `byteplus.script` still resolves under `assets/p/` so the computed plugin base is correct.
