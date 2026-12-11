import { chromium } from '@playwright/test'
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const ctx = await browser.newContext({ viewport: { width: 1360, height: 860 } })
await ctx.addInitScript(() => { if (!localStorage.getItem('pulse-settings')) localStorage.setItem('pulse-settings', JSON.stringify({ state: { crossfadeSeconds: 6 }, version: 1 })) })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push('PAGEERR ' + String(e).slice(0, 160)))
page.on('console', (m) => { if (m.type() === 'error' && !/404|ERR_INTERNET/.test(m.text())) errors.push('CONSOLE ' + m.text().slice(0, 160)) })
page.on('dialog', (d) => d.accept())
const results = []
const check = async (name, fn) => { try { const r = await fn(); results.push([r === false ? 'FAIL' : 'ok', name, r === true || r === undefined || r === false ? '' : r]) } catch (e) { results.push(['FAIL', name, String(e.message).split('\n')[0].slice(0, 160)]) } }
const B = 'http://localhost:3100'
const decks = () => page.evaluate(() => [...document.querySelectorAll('audio')].map((a) => ({ playing: !a.paused, t: +a.currentTime.toFixed(1), src: !!a.getAttribute('src'), active: a.dataset.active })))

await check('crossfade: both decks audible near the end', async () => {
  await page.goto(B + '/search?q=rolex theme background score'); await page.locator('.row').first().waitFor()
  const titles = await page.locator('.row-main b').allTextContents(); const i = Math.max(0, titles.findIndex((t) => /Rolex Theme/.test(t)))
  for (const j of [i + 1]) { await page.locator('.row').nth(j).getByRole('button', { name: /More actions/ }).click(); await page.getByRole('menuitem', { name: 'Add to queue' }).click() }
  await page.locator('.row').nth(i).click(); await page.waitForTimeout(3000)
  await page.evaluate(() => { const a = document.querySelector('audio[data-active="true"]'); a.currentTime = a.duration - 5 }); await page.waitForTimeout(1800)
  const d = await decks(); return d.filter((x) => x.playing).length === 2 ? 'two decks playing' : JSON.stringify(d)
})
await check('gapless: next track takes over after the fade', async () => { await page.waitForTimeout(7000); const d = await decks(); const playing = d.filter((x) => x.playing); return playing.length === 1 && playing[0].t > 1 ? `one deck, t=${playing[0].t}` : JSON.stringify(d) })
await check('media session metadata', async () => { const m = await page.evaluate(() => navigator.mediaSession.metadata && { t: navigator.mediaSession.metadata.title, a: navigator.mediaSession.metadata.artist, art: navigator.mediaSession.metadata.artwork.length }); return m ? JSON.stringify(m).slice(0, 100) : false })
await check('playlist name is rendered as text, not HTML', async () => {
  await page.goto(B + '/search?q=kesariya'); await page.locator('.row').first().waitFor()
  await page.locator('.row').first().getByRole('button', { name: /More actions/ }).click(); await page.getByRole('menuitem', { name: 'Add to playlist…' }).click()
  await page.getByPlaceholder('Playlist name').fill('<img src=x onerror=window.__xss=1>'); await page.getByRole('button', { name: 'Create' }).click()
  await page.locator('a[href="/library"]').first().click(); await page.getByRole('tab', { name: /Playlists/ }).click(); await page.waitForTimeout(500)
  return !(await page.evaluate(() => window.__xss)) && (await page.locator('.playlist-card b').first().textContent()).includes('<img')
})
await check('download shows progress and can be cancelled', async () => {
  await page.goto(B + '/search?q=kesariya arijit'); await page.locator('.row').first().waitFor()
  await page.route('**/api/stream?**', async (r) => { await new Promise((res) => setTimeout(res, 1500)); r.continue() })
  for (const i of [0, 1]) { await page.locator('.row').nth(i).getByRole('button', { name: /More actions/ }).click(); await page.getByRole('menuitem', { name: 'Download' }).click() }
  await page.locator('a[href="/library"]').first().click(); await page.getByRole('tab', { name: /Downloads/ }).click()
  await page.locator('.download-queue li').first().waitFor({ timeout: 5000 })
  const n = await page.locator('.download-queue li').count()
  await page.locator('.download-queue').getByRole('button', { name: 'Cancel' }).last().click(); await page.waitForTimeout(300)
  return `${n} queued, ${await page.locator('.download-queue li').count()} after cancel`
})
await check('downloads eventually finish and rows show', async () => { await page.getByRole('tab', { name: /Downloads/ }).click(); await page.locator('.row').first().waitFor({ timeout: 40000 }); return `${await page.locator('.row').count()} saved` })
await check('remove download', async () => { await page.locator('.row').first().getByRole('button', { name: /More actions/ }).click(); await page.getByRole('menuitem', { name: 'Remove download' }).click(); await page.waitForTimeout(500); return (await page.locator('.row').count()) === 0 })
await check('unknown playlist / collection pages are handled', async () => { await page.goto(B + '/playlist?id=nope'); const a = await page.getByText('That playlist does not exist.').count(); await page.goto(B + '/collection/bogus/x'); return a === 1 && (await page.getByText('That page does not exist.').count()) === 1 })
await check('API validation + guards', async () => { const r = await Promise.all(['/api/stream?id=bad', '/api/lyrics?id=bad', '/api/next?id=!!', '/api/counterpart?id=x', '/api/search'].map((u) => page.evaluate((x) => fetch(x).then((r) => r.status), u))); return r.every((s) => s === 400) ? 'all 400' : JSON.stringify(r) })
await check('cross-site stream request refused', async () => { const r = await ctx.request.get(B + '/api/stream?id=Xbkxb3FgCCA', { headers: { 'Sec-Fetch-Site': 'cross-site', Range: 'bytes=0-10' } }); return r.status() === 403 ? '403' : `status ${r.status()}` })
console.log(results.map((r) => `${r[0].padEnd(4)} ${r[1].padEnd(52)} ${r[2]}`).join('\n'))
console.log('errors', errors.slice(0, 6))
await browser.close()
