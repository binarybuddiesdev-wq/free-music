import { test, expect } from '@playwright/test'
import { pinInterface } from './helpers'

/** A persisted session (what the app restores on reload) so the player UI renders without any network. */
const restoredSession = {
  state: {
    currentSong: {
      id: 'e2e-song',
      title: 'E2E Song',
      artist: 'E2E Artist',
      album: 'E2E Album',
      duration: 200,
      image: '',
      downloadUrl: '',
      language: 'telugu',
    },
    volume: 1,
    muted: false,
    mode: 'audio',
  },
  version: 0,
}

test.describe('Audio Player & Controls Flow', () => {
  test.beforeEach(async ({ page }) => { await pinInterface(page, 'legacy') })

  test('keyboard shortcuts do not crash when no song is active', async ({ page }) => {
    await page.goto('/')

    for (const key of ['Space', 'KeyK', 'KeyJ', 'KeyL', 'KeyM']) await page.keyboard.press(key)

    await expect(page.locator('body')).toBeVisible()
  })

  test('queue drawer opens from the mini player and closes with Escape', async ({ page }) => {
    await page.addInitScript((session) => {
      localStorage.setItem('ytm-player', JSON.stringify(session))
    }, restoredSession)
    await page.goto('/')

    const drawer = page.getByRole('dialog', { name: 'Up next queue' })
    await expect(drawer).toBeHidden()

    await page.getByRole('button', { name: 'Open queue' }).click()
    await expect(drawer).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(drawer).toBeHidden()
  })
})

test.describe('Interaction polish', () => {
  test('repeated toasts collapse into one with a counter', async ({ page }) => {
    await page.goto('/')
    const toast = page.locator('.toast', { hasText: 'You are offline' })
    // The listener is attached at hydration: keep raising the event until the app reacts
    await expect(async () => {
      await page.evaluate(() => window.dispatchEvent(new Event('offline')))
      await expect(toast).toBeVisible({ timeout: 500 })
    }).toPass({ timeout: 15_000 })
    await page.evaluate(() => window.dispatchEvent(new Event('offline')))
    await expect(page.locator('.toast', { hasText: 'You are offline' })).toHaveCount(1)
    await expect(toast.locator('.toast-count')).toHaveText(/×\d+/)
  })

  test('home sections below the fold load lazily', async ({ page }) => {
    const sectionRequests: string[] = []
    page.on('request', (r) => { if (r.url().includes('/api/search') && r.url().includes('section=')) sectionRequests.push(r.url()) })
    await page.goto('/')
    await page.waitForLoadState('networkidle')
    // 13 curated sections exist; only the ones near the viewport may have been requested
    expect(sectionRequests.length).toBeLessThan(13)
  })
})
