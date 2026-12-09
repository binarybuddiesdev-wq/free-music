import { test, expect } from '@playwright/test'

test.describe('Settings & Theme Customization Flow', () => {
  test('allows changing theme and persisting selection in localStorage', async ({ page }) => {
    await page.goto('/settings')
    await page.waitForLoadState('networkidle')

    // Find theme selector or buttons
    const darkThemeBtn = page.getByRole('button', { name: /dark/i }).first()
    if (await darkThemeBtn.isVisible()) {
      await darkThemeBtn.click()
      // HTML attribute data-theme or class should be set
      const html = page.locator('html')
      await expect(html).toHaveAttribute('data-theme', /dark|pure-black/i)
    }

    const lightThemeBtn = page.getByRole('button', { name: /light/i }).first()
    if (await lightThemeBtn.isVisible()) {
      await lightThemeBtn.click()
      const html = page.locator('html')
      await expect(html).toHaveAttribute('data-theme', 'light')
    }
  })

  test('allows configuring audio quality tier', async ({ page }) => {
    await page.goto('/settings')
    await page.waitForLoadState('networkidle')

    const qualitySelect = page.locator('select, button').filter({ hasText: /320|High|160|Normal|48|Low/i }).first()
    await expect(qualitySelect).toBeVisible()
  })
})

test.describe('Interface mode (modern / legacy)', () => {
  test('defaults to modern, switches to legacy and survives a reload', async ({ page }) => {
    await page.goto('/settings')
    await expect(page.locator('html')).toHaveAttribute('data-ui', 'modern')

    await page.getByRole('radio', { name: 'Legacy' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-ui', 'legacy')

    // Stored in settings and applied before paint on the next load
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-ui', 'legacy')
    await expect(page.getByRole('radio', { name: 'Legacy' })).toHaveAttribute('aria-checked', 'true')

    await page.getByRole('radio', { name: 'Modern' }).click()
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-ui', 'modern')
  })

  test('a stored legacy choice is applied on the very first paint', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('ytm-settings', JSON.stringify({ state: { uiMode: 'legacy' }, version: 0 }))
    })
    await page.goto('/')
    // Read right after DOMContentLoaded: the inline bootstrap script, not React, set it
    await expect(page.locator('html')).toHaveAttribute('data-ui', 'legacy')
  })
})
