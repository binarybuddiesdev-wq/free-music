# Contributing to Free Music

Thank you for your interest in contributing to **Free Music**! This project is an open-source, YouTube Music-style web app (JioSaavn catalog, LRCLIB lyrics) engineered with Next.js 15, React 19, Zustand, Tailwind CSS v4, and the Web Audio API.

---

## 1. Development Setup

### Prerequisites
- **Node.js**: v20+ (CI uses v24)
- **pnpm**: v9+ (`npm install -g pnpm`)

### Installation & Starting
```bash
# Clone the repository
git clone https://github.com/your-username/free-music.git
cd free-music

# Install monorepo dependencies
pnpm install

# Start development server
pnpm dev
```
Open [http://localhost:3000](http://localhost:3000) to view the application in your browser.

---

## 2. Rules & Development Standards

The rules live in a single place: **[`CLAUDE.md`](CLAUDE.md)**. It applies to human contributors as well as AI assistants and covers the stack, repository layout, architectural invariants (audio ownership, API contracts, theming tokens, `rem` typography, service worker versioning, and more), code conventions and the pre-merge checklist. Read it before your first change.

Highlights:
- Audio is controlled only by `AudioManager.tsx`; UI drives playback through the Zustand stores.
- Colors come from the CSS variables in `app/globals.css`; font sizes are `rem`.
- No `any`; unit tests import the real modules.
- Upstream failures are errors (HTTP 502), never empty results.

---

## 3. Pull Request Checklist

Before submitting a pull request, run:

```bash
pnpm --filter web test    # all unit tests pass
pnpm --filter web lint    # zero warnings
pnpm --filter web build   # succeeds
```

UI, player or service-worker changes also need `pnpm --filter web test:e2e`, and `pnpm --filter web test:e2e:offline` for service-worker or offline changes (run `pnpm --filter web exec playwright install chromium` once first).

Report anything you could not verify (for example live YouTube or CDN behaviour) in the pull request description instead of implying it was checked.
