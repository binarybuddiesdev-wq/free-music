/* Pulse service worker: keeps the app shell available offline.
 * It never touches /api/ (streams, ranges, lyrics must always be live) or non-GET requests.
 * Changing the rules or SHELL_URLS below? Bump CACHE_VERSION so old caches are dropped. */
const CACHE_VERSION = 'pulse-v3'
/* Pages that exist without data, cached on install so the app opens offline on a first visit too. */
const SHELL_URLS = ['/', '/library', '/search', '/settings', '/playlist']
const STATIC_CACHE = `${CACHE_VERSION}-static`
const PAGES_CACHE = `${CACHE_VERSION}-pages`

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(PAGES_CACHE)
    // One missing page must not block installing the worker
    await Promise.allSettled(SHELL_URLS.map((url) => cache.add(url)))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter((k) => !k.startsWith(CACHE_VERSION)).map((k) => caches.delete(k)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET' || req.headers.has('range')) return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return

  if (url.pathname.startsWith('/_next/static/') || /\.(?:png|svg|ico|woff2?)$/.test(url.pathname)) {
    event.respondWith(cacheFirst(req))
  } else if (req.mode === 'navigate') {
    event.respondWith(networkFirstPage(req))
  }
})

async function cacheFirst(req) {
  const cache = await caches.open(STATIC_CACHE)
  const hit = await cache.match(req)
  if (hit) return hit
  const res = await fetch(req)
  if (res.ok) cache.put(req, res.clone())
  return res
}

async function networkFirstPage(req) {
  const cache = await caches.open(PAGES_CACHE)
  try {
    const res = await fetch(req)
    if (res.ok) cache.put(req, res.clone())
    return res
  } catch {
    // Offline: the page itself, or any cached page (the app is client-rendered, so any shell can boot it)
    return (await cache.match(req)) || (await cache.match(req, { ignoreSearch: true })) || (await cache.match('/')) || Response.error()
  }
}
