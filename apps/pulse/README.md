# Pulse

A YouTube Music client for the browser (Next.js 15, React 19, TypeScript strict, Zustand). Personal project, not affiliated with YouTube or Google.

```bash
pnpm --filter pulse dev        # http://localhost:3100
pnpm --filter pulse test       # unit tests (node --test over lib/*.test.mjs)
pnpm --filter pulse lint       # must report 0 warnings
pnpm --filter pulse build      # production build + type check
pnpm --filter pulse test:e2e   # Playwright; every /api call is mocked, no network needed
```

## How it works

- **Catalog and streams** come from `youtubei.js` on the server only. Streams use the visionOS client, whose URLs play from any offset without a proof-of-origin token. `/api/stream` is a same-origin, Range-aware proxy (host allow-list, 1 MiB chunks, retry on stale URLs).
- **Audio engine** (`audio/engine.ts`) is the only owner of audio output: two decks, per-deck gain nodes, a shared 10-band EQ, equal-power crossfade, gapless preloading, sleep-timer fade.
- **Video** plays on a silent video-only element slaved to the audio clock (`audio/video-sync.ts`); music never depends on the picture.
- **Lyrics** come from LRCLIB, falling back to YouTube Music's own, and are only shown when title, artist, length and script/language all match the recording (`lib/lyrics-match.ts`).
- **Library** (liked songs, playlists, history, search history) lives in `localStorage`; stored and imported data is rebuilt through validators first (`lib/track.ts`, `lib/library-backup.ts`). **Downloads** live in IndexedDB and play from blob URLs.
- **Scrobbling** to ListenBrainz and Last.fm runs in the browser with the user's own credentials, which never leave the device and are excluded from backups.

## Conventions

- Pure logic lives in `lib/*.ts` with explicit `.ts` relative imports so Node can test it directly; components stay thin.
- Anything read from storage, a file or the network goes through a validator before it reaches state.
- The service worker (`public/sw.js`) never touches `/api/`; bump `CACHE_VERSION` when its rules or `SHELL_URLS` change.

## Not possible in a browser

Spotify import, Discord presence, Chromecast, Listen Together, USB DAC / bit-perfect output, Wear OS, Google Drive backup, spatial audio.
