# GEMINI.md

Guidance for Gemini and Antigravity agents working in this repository.

All rules — commands, directory layout, architectural invariants, code conventions and the verification checklist — are in **[`CLAUDE.md`](CLAUDE.md)**, the single source of truth for every assistant. Domain notes (search vs. discovery, autoplay, lyrics, offline) are in [`AGENTS.md`](AGENTS.md).

Before reporting a task complete, run from the repository root:

```bash
pnpm --filter web test    # all unit tests pass
pnpm --filter web lint    # zero warnings
pnpm --filter web build   # succeeds
```

For UI, player or service-worker changes also run `pnpm --filter web test:e2e` (and `test:e2e:offline` for offline work).
