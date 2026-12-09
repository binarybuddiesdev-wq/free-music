/* Free Music service worker — hand-written, no build step.
 * Bump CACHE_VERSION whenever the caching rules or SHELL_URLS change.
 * Audio is intentionally NOT cached here: offline songs live in IndexedDB (lib/offline-storage.ts). */
const CACHE_VERSION = 'v4'
const SHELL_CACHE = `fm-shell-${CACHE_VERSION}`
const STATIC_CACHE = `fm-static-${CACHE_VERSION}`
const IMAGE_CACHE = `fm-images-${CACHE_VERSION}`
// App Router client transitions fetch route data (RSC payloads), not documents
const ROUTE_DATA_CACHE = `fm-route-data-${CACHE_VERSION}`
const CURRENT_CACHES = [SHELL_CACHE, STATIC_CACHE, IMAGE_CACHE, ROUTE_DATA_CACHE]

const OFFLINE_URL = '/offline.html'
const SHELL_URLS = ['/', OFFLINE_URL, '/manifest.json', '/icons/icon-192.png', '/icons/icon-512.png']
const MAX_PAGE_ENTRIES = 50
const MAX_IMAGE_ENTRIES = 200
const MAX_ROUTE_DATA_ENTRIES = 50

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_URLS)).then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  // Also removes caches left by the old workbox worker (start-url, audio-cache, api-cache, …)
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !CURRENT_CACHES.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)

  // Audio streams (range requests), media files and API calls always go straight to the network
  if (request.headers.has('range')) return
  if (url.pathname.startsWith('/api/')) return
  if (/\.(mp4|m4a|mp3|aac|ogg|webm)$/i.test(url.pathname)) return

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(event, url))
    return
  }
  if (request.headers.get('RSC') === '1') {
    event.respondWith(handleRouteData(event, url))
    return
  }
  if (url.origin === self.location.origin && url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheFirst(event, STATIC_CACHE))
    return
  }
  // Self-hosted fonts never change under the same URL within a deploy
  if (url.origin === self.location.origin && url.pathname.startsWith('/fonts/')) {
    event.respondWith(cacheFirst(event, STATIC_CACHE))
    return
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(staleWhileRevalidate(event, STATIC_CACHE))
    return
  }
  if (request.destination === 'image' && url.origin === self.location.origin) {
    event.respondWith(staleWhileRevalidate(event, IMAGE_CACHE, MAX_IMAGE_ENTRIES))
  }
})

/**
 * Runs a cache write/trim that must outlive the response. Registered with `waitUntil` so the worker
 * is not terminated mid-write, and isolated so a storage failure never breaks the response itself.
 */
function persist(event, work) {
  event.waitUntil(work().catch(() => {}))
}

async function handleNavigation(event, url) {
  const cache = await caches.open(SHELL_CACHE)
  try {
    const response = await fetch(event.request)
    if (response.ok) {
      const copy = response.clone()
      persist(event, async () => {
        await cache.put(url.pathname, copy)
        await trimCache(SHELL_CACHE, MAX_PAGE_ENTRIES + SHELL_URLS.length)
      })
    }
    return response
  } catch {
    return (
      (await cache.match(url.pathname)) ||
      (await cache.match('/')) ||
      (await cache.match(OFFLINE_URL)) ||
      new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } })
    )
  }
}

/** Network first; offline, serve the last payload of the same kind seen for that page. With none, the failed fetch makes the router fall back to a full navigation, which handleNavigation serves. */
async function handleRouteData(event, url) {
  const cache = await caches.open(ROUTE_DATA_CACHE)
  // Keyed by path only (the `_rsc` query value changes per request). Router prefetches may carry a PARTIAL
  // payload for dynamic routes, so they live under their own key and only ever answer other prefetches.
  const base = url.pathname + url.search.replace(/([?&])_rsc=[^&]*&?/, '$1').replace(/[?&]$/, '')
  const key = event.request.headers.has('Next-Router-Prefetch') ? `${base}#prefetch` : base
  try {
    const response = await fetch(event.request)
    if (response.ok) {
      const copy = response.clone()
      persist(event, async () => {
        await cache.put(key, copy)
        await trimCache(ROUTE_DATA_CACHE, MAX_ROUTE_DATA_ENTRIES)
      })
    }
    return response
  } catch (err) {
    const cached = await cache.match(key)
    if (cached) return cached
    throw err
  }
}

async function cacheFirst(event, cacheName) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(event.request)
  if (cached) return cached
  const response = await fetch(event.request)
  if (response.ok) {
    const copy = response.clone()
    persist(event, () => cache.put(event.request, copy))
  }
  return response
}

async function staleWhileRevalidate(event, cacheName, maxEntries) {
  const { request } = event
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request)

  const refresh = fetch(request).then((response) => {
    // Opaque (cross-origin no-cors) responses are not ok and are never stored
    if (response.ok) {
      const copy = response.clone()
      persist(event, async () => {
        await cache.put(request, copy)
        if (maxEntries) await trimCache(cacheName, maxEntries)
      })
    }
    return response
  })

  if (cached) {
    // Keep the worker alive for the background refresh; an offline refresh failure is expected and harmless
    event.waitUntil(refresh.catch(() => {}))
    return cached
  }
  return refresh
}

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName)
  const keys = await cache.keys()
  if (keys.length <= maxEntries) return
  await Promise.all(keys.slice(0, keys.length - maxEntries).map((k) => cache.delete(k)))
}
