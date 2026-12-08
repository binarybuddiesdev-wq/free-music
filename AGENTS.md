# AGENTS.md

Guidance for AI coding assistants (Codex, Cursor, Copilot, Gemini, …) and new engineers.

**The rules live in [`CLAUDE.md`](CLAUDE.md)** — stack, commands, layout, architectural invariants, code conventions and the pre-merge checklist. It is the single source of truth and applies to every assistant; read it first. This file only adds domain notes that are not rules.

## Before you finish

```bash
pnpm --filter web test    # all unit tests pass
pnpm --filter web lint    # zero warnings
pnpm --filter web build   # succeeds
```

UI, player or service-worker changes also need `pnpm --filter web test:e2e` (and `test:e2e:offline` for offline work). See `CLAUDE.md` §5.

## Domain notes

- **Search vs. discovery.** `searchSongs` (user queries) applies typo correction, entity extraction and relevance filtering. `getSectionSongs` (home carousels) must not: curated songs rarely contain words like "hits" in their titles and would be filtered out. `isDiscoveryQuery` in `lib/search-engine.ts` tells generic browse queries ("telugu hits") from specific ones.
- **Autoplay and radio.** `getSongRecommendations` (served at `/api/search?recommendSongId=…`) blends the artist's songs with language trending lists. `AudioManager` prefetches them about 12 seconds before the last queued track ends and appends via `appendSongs`; at the actual end it reuses that same request.
- **Lyrics.** Fetched from LRCLIB through `/api/lyrics`. The user's sync nudge (`lyricsOffset`, ±5 s in 0.5 s steps) is clamped inside the settings store.
- **Visualizer.** Reads the `AnalyserNode` (`fftSize` 64) from `getAudioAnalyser()` and stops drawing frames while paused.
- **Offline.** Downloads (audio plus cover art) live in IndexedDB; pages, static assets and App Router route data are cached by the hand-written `public/sw.js`. There is no Workbox.
