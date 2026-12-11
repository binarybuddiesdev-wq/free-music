import { expect, test } from '@playwright/test'
import { mockApi } from './helpers'

test.beforeEach(async ({ page }) => { await mockApi(page) })

test('queue: add, reorder by drag, clear up next', async ({ page }) => {
  await page.goto('/search?q=test')
  await page.locator('.row').first().click()
  for (const i of [1, 2, 3]) {
    await page.locator('.row').nth(i).getByRole('button', { name: /More actions/ }).click()
    await page.getByRole('menuitem', { name: 'Add to queue' }).click()
  }
  await page.getByRole('button', { name: 'Queue' }).first().click()
  await expect(page.locator('.queue li')).toHaveCount(4)
  await page.locator('.queue li').nth(1).dragTo(page.locator('.queue li').nth(3))
  await expect(page.locator('.queue li .row-main b').nth(3)).toHaveText('Test Song 2')
  await expect(page.locator('.queue li.is-current .row-main b')).toHaveText('Test Song 1')
  await page.getByRole('button', { name: 'Clear up next' }).click()
  await expect(page.locator('.queue li')).toHaveCount(1)
})

test('settings persist across a reload', async ({ page }) => {
  await page.goto('/settings')
  const reduce = page.getByRole('switch', { name: /Reduce motion/ })
  await reduce.click()
  await expect(reduce).toBeChecked()
  await page.reload()
  await expect(page.getByRole('switch', { name: /Reduce motion/ })).toBeChecked()
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
})

test('mobile layout keeps the dock and navigation reachable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 })
  await page.goto('/search?q=test')
  await page.locator('.row').first().click()
  await expect(page.locator('.dock')).toBeVisible()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(1)
})
