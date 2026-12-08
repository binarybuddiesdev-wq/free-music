# GitHub Copilot Instructions — Free Music

All rules for this repository (stack, layout, architectural invariants, code conventions and the verification checklist) live in [`CLAUDE.md`](../CLAUDE.md), the single source of truth for every assistant. Read it before suggesting changes. Domain notes are in [`AGENTS.md`](../AGENTS.md).

Verify every change with:

```bash
pnpm --filter web test
pnpm --filter web lint
pnpm --filter web build
```

UI, player or service-worker changes also need `pnpm --filter web test:e2e` (and `test:e2e:offline` for offline work).
