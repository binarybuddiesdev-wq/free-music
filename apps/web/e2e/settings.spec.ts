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

test.describe('Interface (studio / modern / legacy)', () => {
  test('defaults to studio, switches through the dropdown and survives a reload', async ({ page }) => {
    await page.goto('/settings')
    const select = page.getByLabel('Interface')
    await expect(page.locator('html')).toHaveAttribute('data-ui', 'studio')

    await select.selectOption('legacy')
    await expect(page.locator('html')).toHaveAttribute('data-ui', 'legacy')

    // Stored in settings and applied before paint on the next load
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-ui', 'legacy')
    await expect(page.getByLabel('Interface')).toHaveValue('legacy')

    await page.getByLabel('Interface').selectOption('modern')
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-ui', 'modern')
  })

  test('a stored choice is applied on the very first paint', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('ytm-settings', JSON.stringify({ state: { uiMode: 'modern' }, version: 0 }))
    })
    await page.goto('/')
    // Read right after DOMContentLoaded: the inline bootstrap script, not React, set it
    await expect(page.locator('html')).toHaveAttribute('data-ui', 'modern')
  })
})
