import { test, expect, type Page } from '@playwright/test'

/** Waits until the service worker is installed AND controlling this page. */
async function waitForServiceWorker(page: Page) {
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
}

test.describe('Offline behaviour (production build + service worker)', () => {
  test('previously visited pages, client-side navigation and the fallback work offline', async ({ page, context }) => {
    // 1. Online: install the worker, then visit pages so they are cached
    await page.goto('/')
    await waitForServiceWorker(page)
    await page.goto('/library')
    await expect(page.getByRole('heading', { name: 'Library' })).toBeVisible()
    await page.goto('/')

    // Client-side transition online: this is what fills the route-data cache
    await page.getByRole('link', { name: 'Library' }).first().click()
    await expect(page).toHaveURL(/\/library$/)
    await expect(page.getByRole('heading', { name: 'Library' })).toBeVisible()
    await page.getByRole('link', { name: 'Home' }).first().click()
    await expect(page).toHaveURL(/\/$/)
    // Give the worker's background cache writes (waitUntil) time to finish
    await page.waitForTimeout(1000)

    // The worker really stored route data (otherwise step 3 could pass on the router's memory cache alone)
    const routeDataEntries = await page.evaluate(async () => (await (await caches.open('fm-route-data-v4')).keys()).length)
    expect(routeDataEntries).toBeGreaterThan(0)

    // 2. Offline: a cached document still loads
    await context.setOffline(true)
    await page.goto('/library')
    await expect(page.getByRole('heading', { name: 'Library' })).toBeVisible()

    // 3. Offline: client-side navigation to a page visited before still works
    await page.getByRole('link', { name: 'Home' }).first().click()
    await expect(page).toHaveURL(/\/$/)
    await page.getByRole('link', { name: 'Library' }).first().click()
    await expect(page.getByRole('heading', { name: 'Library' })).toBeVisible()

    // 4. Offline: a page never visited gets an app fallback, not the browser's error page
    const response = await page.goto('/explore')
    expect(response?.status()).toBeLessThan(500)
    await expect(page.locator('body')).not.toContainText('ERR_INTERNET_DISCONNECTED')

    await context.setOffline(false)
  })

  test('the worker serves the offline shell assets and never intercepts API calls', async ({ page }) => {
    await page.goto('/')
    await waitForServiceWorker(page)
    const cacheNames = await page.evaluate(() => caches.keys())
    expect(cacheNames).toEqual(expect.arrayContaining([expect.stringMatching(/^fm-shell-v4$/)]))
    // API responses must never be stored by the worker
    const apiCached = await page.evaluate(async () => {
      for (const name of await caches.keys()) {
        const cache = await caches.open(name)
        if ((await cache.keys()).some((r) => new URL(r.url).pathname.startsWith('/api/'))) return true
      }
      return false
    })
    expect(apiCached).toBe(false)
  })
})
