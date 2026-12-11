import { chromium } from '@playwright/test'
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const ctx = await browser.newContext({ viewport: { width: 1360, height: 860 } })
const page = await ctx.newPage()
const errors = []; page.on('pageerror', (e) => errors.push(String(e).slice(0, 150)))
const R = (n, v) => console.log(n.padEnd(40), v)
const act = () => page.evaluate(() => { const a = document.querySelector('audio[data-active="true"]'); return { paused: a.paused, rate: a.playbackRate, t: +a.currentTime.toFixed(1) } })
await page.goto('http://localhost:3100/search?q=rolex theme background score'); await page.locator('.row').first().waitFor()
const titles = await page.locator('.row-main b').allTextContents(); const i = Math.max(0, titles.findIndex((t) => /Rolex Theme/.test(t)))
await page.locator('.row').nth(i + 1).getByRole('button', { name: /More actions/ }).click(); await page.getByRole('menuitem', { name: 'Add to queue' }).click()
await page.locator('.row').nth(i).click(); await page.waitForTimeout(2500)
// speed via player menu
await page.locator('.dock-track').click(); await page.locator('.np-top-right button').first().click()
await page.getByRole('button', { name: '1.5×' }).or(page.getByRole('radio', { name: /1\.5/ })).first().click().catch(() => R('speed control', 'label not found'))
await page.waitForTimeout(500); R('speed 1.5 applied to element', (await act()).rate)
// equalizer preset
const eq = page.getByRole('switch', { name: /Equali[sz]er/ }); if (await eq.count()) { await eq.click(); R('equalizer toggled', await eq.getAttribute('aria-checked') ?? await eq.isChecked()) }
// sleep: end of song
await page.getByRole('button', { name: 'End of song' }).click()
await page.keyboard.press('Escape')
await page.evaluate(() => { const a = document.querySelector('audio[data-active="true"]'); a.currentTime = a.duration - 3 })
await page.waitForTimeout(9000)
R('stopped after the song (no advance)', JSON.stringify(await act()) + ' | title: ' + (await page.locator('.dock b').first().textContent()))
console.log('errors', errors)
await browser.close()
