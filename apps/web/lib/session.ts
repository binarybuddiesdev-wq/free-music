/**
 * Random page per key. A pick is reused while it is fresh (30 min) — within a page load AND across
 * reloads when a storage is available — so React Query can serve cached sections instantly. After
 * the window a new page is picked, which is what brings fresh songs.
 *
 * Pure module: no imports (unit-tested with node --test).
 */
export const PAGE_REUSE_MS = 30 * 60 * 1000
const STORAGE_KEY = 'ytm-session-pages'

export interface PageStorage {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
}

interface Pick {
  page: number
  at: number
}

export function createSessionPages(options: {
  storage?: PageStorage
  now?: () => number
  ttlMs?: number
} = {}) {
  const { storage, now = Date.now, ttlMs = PAGE_REUSE_MS } = options
  const picks = new Map<string, Pick>()

  if (storage) {
    try {
      const raw = storage.getItem(STORAGE_KEY)
      const parsed: unknown = raw ? JSON.parse(raw) : null
      if (parsed && typeof parsed === 'object') {
        for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
          const v = value as Partial<Pick> | null
          if (v && Number.isInteger(v.page) && (v.page as number) >= 1 && typeof v.at === 'number') {
            picks.set(key, { page: v.page as number, at: v.at })
          }
        }
      }
    } catch {
      // Unreadable storage: every key simply gets a new page
    }
  }

  function persist() {
    if (!storage) return
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(picks)))
    } catch {
      // Quota or private mode: pages stay in memory for this load only
    }
  }

  return function sessionPage(key: string, maxPage = 8, random: () => number = Math.random): number {
    const t = now()
    const existing = picks.get(key)
    if (existing && t - existing.at < ttlMs && existing.page <= maxPage) return existing.page
    const page = Math.floor(random() * maxPage) + 1
    picks.set(key, { page, at: t })
    persist()
    return page
  }
}

const defaultStorage: PageStorage | undefined =
  typeof window !== 'undefined' && typeof window.localStorage !== 'undefined' ? window.localStorage : undefined

export const sessionPage = createSessionPages({ storage: defaultStorage })
