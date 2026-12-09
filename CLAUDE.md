# CLAUDE.md

Guidance for Claude Code on **Free Music**, a YouTube Music-style PWA. Stack: Next.js 15 (App Router), React 19, TypeScript (strict), Zustand, TanStack Query, Tailwind CSS v4, JioSaavn for the catalog, LRCLIB for lyrics. pnpm monorepo; the only app is `apps/web`.

`AGENTS.md` and `GEMINI.md` carry similar guidance for other assistants. If they disagree with this file, this file wins.

## 1. Commands

Run everything from the repository root.

```bash
pnpm dev                              # dev server (http://localhost:3000)
pnpm --filter web test                # unit tests: node --test over lib/*.test.mjs (new files are picked up automatically)
pnpm --filter web lint                # ESLint, must report 0 warnings
pnpm --filter web build               # production build + type check
pnpm --filter web test:e2e            # Playwright against the dev server
pnpm --filter web test:e2e:offline    # Playwright against a production build with the service worker (builds first)
```

## 2. Layout

| Path | What lives there |
| --- | --- |
| `apps/web/app/` | Routes, API routes (`api/search`, `api/lyrics`, `api/video-id`), `globals.css` (design tokens) |
| `apps/web/components/` | UI. `AudioManager.tsx` owns audio; `audio/` has its hooks (media session, shortcuts) |
| `apps/web/stores/` | Zustand stores: `player`, `queue`, `library`, `settings`, `ui` |
| `apps/web/lib/` | Framework-free logic. Files with a `.test.mjs` next to them are unit-tested |
| `apps/web/public/sw.js` | Hand-written service worker (no build step) |
| `apps/web/test/` | Test setup: `alias-loader.mjs` (resolves `@/` and extensionless TS imports) |

## 3. Invariants

### Audio
1. Audio is controlled only by `components/AudioManager.tsx`. Never create `<audio>` or `new Audio()` in pages or widgets; UI drives playback through `usePlayerStore` / `useQueueStore`.
2. `createMediaElementSource` is called once, in `AudioManager.tsx`, and the element keeps `crossOrigin="anonymous"`. `getAudioAnalyser()` exposes the `AnalyserNode` to `VisualizerCanvas.tsx`.
3. Start audio only through `playElement()` (`player.store.ts`) so a rejected `play()` cannot leave the UI showing "playing".
4. Every track change has exactly one owner. After every `await` (recommendations, offline lookup, crossfade completion) re-check the current song/queue before mutating state or advancing. A crossfade is cancelled by pause, backward seek, track change and `ended` (`cancelFade`). Fades (crossfade, sleep timer) ramp Web Audio gain nodes (`fadeGain`, `sleepGain`), never `el.volume` (iOS ignores it, background tabs pause `requestAnimationFrame`); `el.volume` is only the user's volume.
5. Bitrate: JioSaavn URLs end in `_48.mp4`, `_160.mp4` or `_320.mp4`; switch with `getAudioQualityUrl(url, quality)`, never by hand.
6. Offline audio lives in IndexedDB (`free_music_db` / `downloaded_songs`, `lib/offline-storage.ts`). `AudioManager` plays it from a blob URL; always revoke the previous blob URL on track change. Writes resolve on transaction commit, not on the request. The next track may be buffered in memory by `PrefetchSlot` (`lib/prefetch-cache.ts`); the slot owns its blob URL until `take()` hands it over, and every other path revokes it.

### Data and API
7. `searchSongs` is for the search box; `getSectionSongs` is for curated carousels. Never route sections through `searchSongs`' relevance filter.
8. An upstream failure is an error, not an empty result: library functions throw, routes answer `502` with `Cache-Control: no-store` (`lib/api-guard.ts`). Only a genuine "not found" may be cached.
9. Client code fetches with `fetchJson` (`lib/fetch-json.ts`, rejects on non-2xx) and builds URLs with `lib/api-urls.ts`. Never `fetch(...).then(r => r.json())` without checking `res.ok`.
10. User-supplied files are validated completely before any state is written (`lib/library-backup.ts` for backup import).

### UI
11. Colors come from CSS variables in `app/globals.css`: `--bg-base`, `--bg-surface`, `--bg-elevated`, `--panel-bg`, `--text-primary/secondary/tertiary`, `--border`. The expanded player's artwork panel uses the theme-independent `--media-*` tokens. Do not hardcode dark-only colors (`#030303`, `#0f0f0f`, `#1f1f1f`). The brand red is `--accent` / `--accent-strong`, the artwork-matched color is `--tint` (set by `ArtworkTint`); never write `#f00`/`#ff0000` in components.
12. Font sizes are `rem` (the Settings font-size choice changes the root size). No pixel `fontSize`; the lyrics size is the one user-controlled exception.
13. The mini player is fixed at the bottom: reserve space with `var(--player-inset)`, never a literal `67`.
14a. Interaction feel: hover, press and focus styles are CSS (`hover-*`, `hover-fade`, `pressable` utilities in `globals.css`), never `onMouseEnter`/`onMouseLeave` style mutation (sticks on touch, re-renders cards). Images use `FadeImage`; toasts go through `showToast(msg, { actionLabel, onAction })` (identical messages collapse); drawers and menus use `useDialogFocus`.
14. Keyboard: handlers on clickable rows use `onEnterSpace`, which ignores keys bubbling from nested controls. Global shortcuts skip interactive targets and already-handled events.

### Platform
15. Keep this guard at the top of `next.config.ts`: `if (typeof (globalThis as any).self === 'undefined') (globalThis as any).self = globalThis`.
16. The service worker never touches `/api/`, range requests or audio files. Change its caching rules or `SHELL_URLS` → bump `CACHE_VERSION` in `public/sw.js`.

## 4. Code conventions

- No `any`; use `unknown` and narrow. Empty `catch {}` blocks need a comment saying why ignoring is safe.
- Pure modules imported by tests (`lib/*.ts`) use relative imports only and no browser or React runtime imports. Erasable TypeScript only (no `enum`, no constructor parameter properties) because Node strips types.
- Unit tests import the real modules. Never re-implement the logic under test inside the test file.
- Keep pure logic in `lib/`, not inside components. Components stay thin.

## 5. Before finishing a task

1. `pnpm --filter web test`: all pass.
2. `pnpm --filter web lint`: zero warnings.
3. `pnpm --filter web build`: succeeds.
4. For UI, player or service-worker changes also run `pnpm --filter web test:e2e` (and `test:e2e:offline` for service-worker or offline changes).

Report what you did not verify (for example live YouTube or CDN behaviour) instead of implying it was checked.
