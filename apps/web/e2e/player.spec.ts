import { test, expect } from '@playwright/test'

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

    const drawer = page.getByRole('complementary', { name: 'Up next queue' })
    await expect(drawer).toBeHidden()

    await page.getByRole('button', { name: 'Open queue' }).click()
    await expect(drawer).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(drawer).toBeHidden()
  })
})
