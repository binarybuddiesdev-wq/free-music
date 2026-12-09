import type { Page } from '@playwright/test'

/** Runs before every navigation: pins the interface so specs written against one layout stay deterministic. */
export async function pinInterface(page: Page, uiMode: 'legacy' | 'modern' | 'studio' | 'marquee' | 'aria'): Promise<void> {
  await page.addInitScript((mode) => {
    try {
      const raw = localStorage.getItem('ytm-settings')
      const parsed = raw ? JSON.parse(raw) : { state: {}, version: 0 }
      parsed.state = { ...(parsed.state ?? {}), uiMode: mode }
      localStorage.setItem('ytm-settings', JSON.stringify(parsed))
    } catch {
      // Storage unavailable: the app default applies
    }
  }, uiMode)
}
