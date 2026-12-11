import { expect, test } from '@playwright/test'
import { mockApi } from './helpers'

test.beforeEach(async ({ page }) => {
  page.on('dialog', (d) => void d.accept())
  await mockApi(page)
})

const menu = (page: import('@playwright/test').Page, i: number) => page.locator('.row').nth(i).getByRole('button', { name: /More actions/ })

test('create a playlist from a song, reorder, rename, delete', async ({ page }) => {
  await page.goto('/search?q=test')
  await page.locator('.row').first().waitFor()
  await menu(page, 0).click()
  await page.getByRole('menuitem', { name: 'Add to playlist…' }).click()
  await page.getByPlaceholder('Playlist name').fill('Mix')
  await page.getByRole('button', { name: 'Create' }).click()
  for (const i of [1, 2]) {
    await menu(page, i).click()
    await page.getByRole('menuitem', { name: 'Add to playlist…' }).click()
    await page.getByRole('button', { name: /Mix/ }).click()
  }
  await page.locator('a[href="/library"]').first().click()
  await page.getByRole('tab', { name: /Playlists/ }).click()
  await page.getByText('Mix', { exact: true }).click()
  await expect(page.locator('.row')).toHaveCount(3)
  await menu(page, 0).click()
  await page.getByRole('menuitem', { name: 'Move down' }).click()
  await expect(page.locator('.row-main b').first()).toHaveText('Test Song 2')
  await page.reload()
  await expect(page.locator('.row')).toHaveCount(3)
  await page.getByRole('button', { name: 'Rename' }).click()
  await page.keyboard.press('Control+A')
  await page.keyboard.type('Road')
  await page.keyboard.press('Enter')
  await expect(page.locator('h1')).toHaveText('Road')
  await page.getByRole('button', { name: 'Delete' }).click()
  await expect(page).toHaveURL(/\/library$/)
})

test('liked songs persist and can be sorted', async ({ page }) => {
  await page.goto('/search?q=test')
  await page.locator('.row').first().waitFor()
  await page.locator('.row').nth(2).getByRole('button', { name: 'Like' }).click()
  await page.locator('.row').nth(0).getByRole('button', { name: 'Like' }).click()
  await page.locator('a[href="/library"]').first().click()
  await expect(page.locator('.row-main b').first()).toHaveText('Test Song 1')
  await page.getByLabel('Sort').selectOption('title')
  await expect(page.locator('.row-main b').first()).toHaveText('Test Song 1')
  await page.reload()
  await expect(page.locator('.row')).toHaveCount(2)
})

test('a bad backup file changes nothing', async ({ page }) => {
  await page.goto('/library')
  await page.locator('input[type=file]').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"other"}') })
  await expect(page.getByText('That is not a Pulse backup.')).toBeVisible()
})

test('search history shows recent searches', async ({ page }) => {
  await page.goto('/search')
  await page.locator('input[aria-label="Search"]').fill('arijit')
  await page.keyboard.press('Enter')
  await page.locator('.row').first().waitFor()
  await page.locator('a[href="/search"]').first().click()
  await expect(page.locator('.recent-searches .chip')).toHaveText(['arijit'])
})
