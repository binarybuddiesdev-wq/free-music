import type { Page } from '@playwright/test'

export const song = (n: number) => ({ id: `song${String(n).padStart(7, '0')}`, title: `Test Song ${n}`, artists: `Artist ${n}`, album: `Album ${n}`, duration: 180 + n, cover: '' })

/** Every API answers from memory: tests never reach YouTube. Audio requests are left pending (a failing stream makes the player skip ahead, which would change what is playing). */
export async function mockApi(page: Page, tracks = [1, 2, 3, 4].map(song)): Promise<void> {
  await page.route('**/api/search**', (r) => r.fulfill({ json: { tracks } }))
  await page.route('**/api/suggest**', (r) => r.fulfill({ json: { suggestions: [] } }))
  await page.route('**/api/home**', (r) => r.fulfill({ json: { shelves: [] } }))
  await page.route('**/api/lyrics**', (r) => r.fulfill({ json: { lyrics: null } }))
  await page.route('**/api/next**', (r) => r.fulfill({ json: { tracks: [] } }))
  await page.route('**/api/stream**', () => new Promise<void>(() => undefined))
}
