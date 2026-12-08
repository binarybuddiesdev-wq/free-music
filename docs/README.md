# Documentation Directory (`docs/`)

Welcome to the internal engineering documentation directory for the **Free Music (YouTube Music Clone)** project.

This directory houses technical specifications, architectural designs, step-by-step implementation plans, initial API research findings, and retrospective audits generated through AI-assisted workflows and engineering best practices.

> **Which documents are current?** `CLAUDE.md`, `docs/architecture/architecture.md` and `docs/features/features.md` are maintained and reflect the code. Everything under `docs/superpowers/` and `docs/research/` is a point-in-time record of how a feature was planned or evaluated; it is kept for history and may describe approaches that were later replaced (for example Workbox, which the hand-written service worker superseded).

---

## Directory Organization

```
docs/
├── README.md                          # Directory index & overview (this document)
├── architecture/                      # System architecture, C4 diagrams, and topology
│   ├── architecture.md                # End-to-end architecture guide & data flows
│   └── codebase-evaluation-and-roadmap.md # Honest evaluation, score breakdown & future roadmap
├── features/                          # Feature index and catalog
│   └── features.md                    # Complete feature inventory & state matrix
├── research/                          # Foundational API discovery & verification research
│   └── music-app-research.md          # Historical API research snapshot (what was evaluated vs. what shipped)
├── code-review-2026-10-08.md          # Codebase audit and the status of every finding
└── superpowers/                       # Structured feature specifications and plans
    ├── specs/                         # Product requirements & design specs
    │   ├── 2026-09-04-ytm-clone-design.md
    │   ├── 2026-09-20-youtube-music-features-design.md
    │   ├── 2026-09-21-continuous-autoplay-offline-downloads-recent-searches.md
    │   ├── 2026-09-21-pwa-full-offline-design.md
    │   ├── 2026-09-21-search-filters-design.md
    │   └── 2026-09-27-visualizer-radio-lyrics.md
    └── plans/                         # Step-by-step implementation & verification plans
        ├── 2026-09-04-music-app-prototype.md
        ├── 2026-09-20-codebase-issue-fixes.md
        ├── 2026-09-20-pwa-and-search-filters.md
        ├── 2026-09-21-continuous-autoplay-offline-downloads-recent-searches.md
        └── 2026-09-27-visualizer-radio-lyrics.md
```

---

## Research & Exploration (`docs/research/`)

- **[`music-app-research.md`](research/music-app-research.md)**: Original live verification and API benchmarking performed on 2026-09-04, documenting:
  - JioSaavn unofficial API endpoints and live streaming behaviors.
  - 320 kbps AAC stream quality validation and zero-ad raw CDN routing.
  - Client-side language filtering invariants.
  - LRCLIB time-synced lyrics integration and fuzzy matching rules.
  - YouTube IFrame video embedding and CORS limitations.

---

## Specifications (`docs/superpowers/specs/`)

Every major feature begins with an exhaustive design specification document outlining:
1. **User Stories & Requirements**: Pain points and user expectations.
2. **Architecture & State Machines**: Zustand store modifications, data contracts, and persistence rules.
3. **Data Flow**: Sequence diagrams and external API interactions (JioSaavn, LRCLIB, YouTube).
4. **Verification Protocol**: Automated unit test cases, visual checks, and edge case coverage.

### Key Specifications:
- **[`2026-09-27-visualizer-radio-lyrics.md`](superpowers/specs/2026-09-27-visualizer-radio-lyrics.md)**: Real-time Web Audio Analyser visualizer (shipped as 32 bars), one-click continuous song radio, and interactive lyrics sync offset toolbar.
- **[`2026-09-21-continuous-autoplay-offline-downloads-recent-searches.md`](superpowers/specs/2026-09-21-continuous-autoplay-offline-downloads-recent-searches.md)**: Zero-gap continuous queue prefetching, IndexedDB audio blob storage, and recent search history.
- **[`2026-09-21-pwa-full-offline-design.md`](superpowers/specs/2026-09-21-pwa-full-offline-design.md)**: Original service worker design (planned with Workbox; superseded by the hand-written `public/sw.js`, see architecture.md section 5).
- **[`2026-09-21-search-filters-design.md`](superpowers/specs/2026-09-21-search-filters-design.md)**: Typo tolerance, phonetic normalizer, multi-stage fallback, and category filtering (Songs, Albums, Artists, Playlists).

---

## Implementation Plans (`docs/superpowers/plans/`)

Implementation plans break down specifications into granular, testable tasks following Test-Driven Development (TDD):
1. **Phase 1: Foundation & State**: Stores, utilities, and test suites.
2. **Phase 2: Core Components & Logic**: UI components, styling, and event hooks.
3. **Phase 3: Integration & Edge Cases**: Lifecycle synchronization and cross-browser handling.
4. **Phase 4: Automated Verification**: `pnpm test`, `pnpm lint`, and production build validation.

---

## Related Global Documentation

- **[`features.md`](features/features.md)**: Comprehensive user-facing catalog of all features in the app.
- **[`ARCHITECTURE.md`](architecture/architecture.md)**: Monorepo architecture, Web Audio graph, PWA caching strategies, and Zustand state flow.
- **[`CLAUDE.md`](../CLAUDE.md)**: Single source of truth for every AI assistant: commands, layout, architectural invariants, conventions and the verification checklist.
- **[`AGENTS.md`](../AGENTS.md)**: Domain notes (search vs. discovery, autoplay, lyrics, offline); points to `CLAUDE.md` for the rules.
- **[`GEMINI.md`](../GEMINI.md)**: Short pointer for Gemini / Antigravity agents.
- **[`CONTRIBUTING.md`](../CONTRIBUTING.md)**: Code contribution standards and pull request workflows.
