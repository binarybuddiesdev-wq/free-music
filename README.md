# Free Music — YouTube Music Web & PWA Clone

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-15.3.4-black.svg)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-blue.svg)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC.svg)](https://tailwindcss.com/)
[![PWA Ready](https://img.shields.io/badge/PWA-Ready-green.svg)](https://web.dev/progressive-web-apps/)

A high-performance, ad-free music streaming Progressive Web Application (PWA) built with **Next.js 15 (App Router)**, **React 19**, **Tailwind CSS v4**, and **Zustand**. Designed with the authentic YouTube Music interface, real-time audio frequency visualizer, instant song radio, time-synchronized karaoke lyrics, intelligent typo-tolerant search, and offline IndexedDB downloads.

---

## Key Features

- **High-Fidelity Audio Streaming**: Direct JioSaavn CDN streaming up to 320 kbps with DES URL decryption.
- **Web Audio Analyser & Visualizer**: Real-time 32-bar audio frequency visualizer canvas rendering responsive waveforms.
- **Instant Song Radio**: One-click radio launcher generating endless continuous recommended queues from any track.
- **Synchronized Karaoke Lyrics**: Real-time synced lyrics with autoscroll, click-to-seek, and interactive `[-0.5s]` / `[+0.5s]` timing offset controls.
- **Intelligent Search Engine**: Multi-stage phonetic typo correction (`"move"` $\rightarrow$ `"movie"`), entity extraction, category filtering (Songs, Albums, Artists, Playlists), and YouTube suggest fallback.
- **Offline Storage & Downloads**: IndexedDB audio and cover-art storage (`free_music_db`) for offline playback with zero bandwidth consumption.
- **Music Video Mode**: Switch any track to its YouTube video (embedded IFrame player); the position hands back to audio when you switch back.
- **Equalizer, Crossfade & Sleep Timer**: 10-band Web Audio equalizer with presets, optional crossfade and gapless preloading, and a sleep timer.
- **Continuous Auto-Play & Background Prefetching**: Seamless gapless queue extension starting 12 seconds prior to track completion.
- **Interactive Drag-and-Drop Queue**: Reorder upcoming songs smoothly via `@dnd-kit`, shuffle, and repeat modes.
- **Full PWA Support**: Installable on Android, iOS, Windows, and macOS. A hand-written service worker caches the app shell, visited pages and route data so the app opens offline; offline songs play from IndexedDB.
- **Dynamic Mood Filters**: Filter the home carousels by vibe (*Chill, Workout, Romantic, Devotional, Party, Sad*, plus language and trending chips).
- **Responsive Theming**: Authentic dark/light system theming implemented with semantic CSS variables.

For an exhaustive feature breakdown, visit [`docs/features/features.md`](docs/features/features.md).

---

## Where the Music Comes From

Free Music does **not** use the YouTube Music API. It combines three independent sources:

| Source | Used for | How |
|---|---|---|
| **JioSaavn** (unofficial `www.jiosaavn.com/api.php`) | The whole catalog (songs, albums, artists, playlists, charts) and the audio streams at 48 / 160 / 320 kbps | Called server-side from `lib/saavn.ts`; media URLs are DES-decrypted, and the browser then streams audio straight from the JioSaavn CDN |
| **LRCLIB** (`lrclib.net/api`) | Time-synced and plain lyrics | `/api/lyrics` |
| **YouTube** | Matching a song to its music video, the embedded video player, and search-suggestion typo fallback | `/api/video-id` uses the YouTube Data API v3 when `YOUTUBE_API_KEY` is set, otherwise a results-page lookup; video mode embeds the YouTube IFrame player; `suggestqueries.google.com` supplies suggestions |

No audio is ever extracted from YouTube (raw stream extraction was found unreliable, see [`docs/research`](docs/research/music-app-research.md)). The JioSaavn endpoints are unofficial and undocumented, so they can change or throttle without notice; upstream failures surface as errors (HTTP 502) instead of empty results.

---

## Architecture at a Glance

```mermaid
graph TD
    Client["Browser / PWA<br/>React 19 + Zustand + React Query"]
    SW["Service Worker (sw.js)<br/>app shell, pages, route data, static, images"]
    IDB[("IndexedDB<br/>offline audio")]
    API["Next.js Route Handlers<br/>/api/search, /lyrics, /video-id, /health"]
    Saavn["JioSaavn API + CDN"]
    LRC["LRCLIB (lyrics)"]
    YT["YouTube: Data API, suggest, IFrame player"]

    Client --> SW
    Client --> IDB
    Client -->|JSON| API
    Client -->|audio stream| Saavn
    API --> Saavn
    API --> LRC
    API --> YT
```

Audio is played only by the global `AudioManager`; UI components drive it through the Zustand `player` and `queue` stores. See [`docs/architecture/architecture.md`](docs/architecture/architecture.md) for the full design, data flows and caching layers.

### Repository Layout

```
apps/web/        Next.js app (app/ routes + API, components/, lib/ logic, stores/, e2e/, public/, vercel.json)
docs/            Architecture, features, research, specs and plans
.github/         CI workflow, issue and PR templates
```

---

## Documentation & AI System Guides

This repository is built and maintained with AI agent workflows. We provide comprehensive documentation for both human engineers and AI assistants:

| Document | Description |
|---|---|
| **[`docs/features/features.md`](docs/features/features.md)** | Exhaustive breakdown of all app features, keyboard shortcuts, and UI interactions. |
| **[`docs/architecture/architecture.md`](docs/architecture/architecture.md)** | System architecture, Web Audio pipeline, data flow diagrams, and Zustand state models. |
| **[`CLAUDE.md`](CLAUDE.md)** | Single source of truth for every AI assistant: commands, layout, architectural invariants, conventions and the verification checklist. |
| **[`AGENTS.md`](AGENTS.md)** | Domain notes for AI assistants and new engineers; defers to `CLAUDE.md` for the rules. |
| **[`GEMINI.md`](GEMINI.md)** | Short pointer for Gemini / Antigravity agents. |
| **[`.cursorrules`](.cursorrules)** | Short pointer for Cursor and Windsurf. |
| **[`.github/copilot-instructions.md`](.github/copilot-instructions.md)** | Short pointer for GitHub Copilot. |
| **[`docs/`](docs/README.md)** | Documentation index: architecture, features, research, the code-review log, and historical specs/plans. |
| **[`CONTRIBUTING.md`](CONTRIBUTING.md)** | Contribution standards, development setup, and pull request checklist. |
| **[`SECURITY.md`](SECURITY.md)** | Security reporting policy and vulnerability disclosure procedures. |
| **[`LICENSE`](LICENSE)** | Open-source MIT License. |

---

## Quick Start

### Prerequisites
- Node.js 20+ or 24+
- `pnpm` 9+

### Installation & Development
```bash
# 1. Install dependencies
pnpm install

# 2. Start local development server
pnpm dev
```
Open [http://localhost:3000](http://localhost:3000) to start listening.

### Environment Variables
Copy `apps/web/.env.example` to `apps/web/.env.local` if you want to set the optional `YOUTUBE_API_KEY`. Without it, video resolution falls back to a zero-config mode, so the app runs with no configuration.

---

## Verification & Quality Assurance

All pull requests and code modifications must pass automated verification:

```bash
# Run unit test suite (Node.js native test runner)
pnpm --filter web test

# Run ESLint validation
pnpm --filter web lint

# Build production bundle (Next.js App Router + PWA Service Worker)
pnpm --filter web build

# Browser end-to-end tests (Playwright; starts its own dev server on :3005)
pnpm --filter web exec playwright install chromium   # first run only
pnpm test:e2e

# Offline / service-worker tests (Playwright against a production build on :3006; builds first)
pnpm --filter web test:e2e:offline
```

CI (`.github/workflows/ci.yml`) runs unit tests, lint and the production build on every push and pull request to `main`, and runs the Playwright dev suite plus the production offline suite in a separate job.

---

## Deployment (Vercel)

1. Import the repository in Vercel.
2. In **Project Settings → General**, set **Root Directory** to `apps/web` (Vercel then uses `apps/web/vercel.json` and installs from the pnpm workspace root automatically).
3. Optionally add `YOUTUBE_API_KEY` under Environment Variables.
4. After the first deploy, check `/`, `/search?q=test` and `/api/health`.

---

## License

This project is open-source and available under the [MIT License](LICENSE).
