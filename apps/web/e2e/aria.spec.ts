import { test, expect } from '@playwright/test'
import { pinInterface } from './helpers'

const song = (n: number) => ({
  id: `e2e-${n}`, title: `Song ${n}`, artist: 'Artist', album: 'Album', duration: 180, image: '', downloadUrl: '', language: 'telugu',
})

test.describe('Aria interface', () => {
  test.beforeEach(async ({ page }) => { await pinInterface(page, 'aria') })

  test('the sidebar closes and reopens smoothly, and the choice survives a reload', async ({ page, isMobile }) => {
    test.skip(isMobile, 'phones use the tab bar instead of the sidebar')
    await page.goto('/settings')
    const sidebar = page.locator('.ar-sidebar')
    const main = page.locator('#main-shell')
    await expect(sidebar).toBeVisible()
    const openMargin = await main.evaluate((el) => parseFloat(getComputedStyle(el).marginLeft))
    expect(openMargin).toBeGreaterThan(200)

    await page.getByRole('button', { name: 'Hide sidebar' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-ar-side', 'closed')
    await expect(sidebar).toBeHidden()
    await expect.poll(() => main.evaluate((el) => parseFloat(getComputedStyle(el).marginLeft))).toBe(0)

    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-ar-side', 'closed')
    await expect(sidebar).toBeHidden()

    await page.getByRole('button', { name: 'Show sidebar' }).click()
    await expect(sidebar).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-ar-side', 'open')
  })

  test('Ctrl+B toggles the sidebar', async ({ page, isMobile }) => {
    test.skip(isMobile, 'no keyboard shortcut on phones')
    await page.goto('/settings')
    // The shortcut is registered once the app has hydrated
    await expect(page.locator('html')).toHaveAttribute('data-ar-ready', '1')
    await page.keyboard.press('Control+b')
    await expect(page.locator('html')).toHaveAttribute('data-ar-side', 'closed')
    await page.keyboard.press('Control+b')
    await expect(page.locator('html')).toHaveAttribute('data-ar-side', 'open')
  })

  test('icon buttons show a tooltip on hover', async ({ page, isMobile }) => {
    test.skip(isMobile, 'no hover on phones')
    await page.goto('/settings')
    await page.getByRole('button', { name: 'Hide sidebar' }).hover()
    const tip = page.getByRole('tooltip')
    await expect(tip).toBeVisible()
    await expect(tip).toContainText('Hide sidebar')
    await expect(tip).toContainText('Ctrl+B')
    await page.mouse.move(600, 500)
    await expect(tip).toBeHidden()
  })

  test('a very long library mounts only the rows near the viewport', async ({ page }) => {
    const liked: Record<string, ReturnType<typeof song>> = {}
    for (let i = 0; i < 5000; i++) liked[`e2e-${i}`] = song(i)
    await page.addInitScript((data) => {
      localStorage.setItem('ytm-library', JSON.stringify({ state: { likedSongs: data, history: [], playlists: {} }, version: 0 }))
    }, liked)
    await page.goto('/library?tab=liked')
    await expect(page.getByText('5000 songs')).toBeVisible()
    const rendered = await page.locator('[role="list"] [role="button"]').count()
    expect(rendered).toBeGreaterThan(0)
    expect(rendered).toBeLessThan(60)

    // Scrolling far down swaps the window; the first row is gone and a late one is mounted
    await page.evaluate(() => window.scrollTo(0, 56 * 4000))
    await expect(page.getByText('Song 4000', { exact: true }).first()).toBeVisible()
    expect(await page.locator('[role="list"] [role="button"]').count()).toBeLessThan(60)
  })
})
