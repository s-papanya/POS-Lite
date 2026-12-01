// Service worker: makes the app installable and quick to open. It caches only the app itself
// (HTML, JS, CSS, icons), never /api data, so figures on screen always come from the server.
//   - pages: network first, falling back to the cached app when offline
//   - /assets/*: hashed by Vite, so cache first (a new deploy gets new file names)
//   - other static files: cache, refreshed in the background
const SHELL = 'pos-lite-shell-v1'
const ASSETS = 'pos-lite-assets-v1'

// Cached files are the same whatever request headers asked for them, so ignore Vary when matching
// (the API server adds "Vary: Origin", and module scripts are requested with an Origin header).
const MATCH = { ignoreVary: true }

const assetUrlsIn = (html) => [...new Set(html.match(/\/assets\/[^"'\s)]+/g) ?? [])]

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const shell = await caches.open(SHELL)
      const res = await fetch('/', { cache: 'no-store' })
      if (res.ok) {
        const html = await res.clone().text()
        await shell.put('/', res)
        await (await caches.open(ASSETS)).addAll(assetUrlsIn(html))
      }
      await shell.addAll(['/manifest.webmanifest', '/icons/icon-192.png', '/favicon.svg'])
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key !== SHELL && key !== ASSETS) await caches.delete(key)
      }
      await self.clients.claim()
    })(),
  )
})

/** After a new version of the page is fetched, drop asset files it no longer uses. */
async function pruneAssets(html) {
  const keep = new Set(assetUrlsIn(html))
  const cache = await caches.open(ASSETS)
  for (const request of await cache.keys()) {
    if (!keep.has(new URL(request.url).pathname)) await cache.delete(request)
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return // always live data

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const res = await fetch(request)
          if (res.ok) {
            const html = await res.clone().text()
            const shell = await caches.open(SHELL)
            event.waitUntil(shell.put('/', new Response(html, { headers: res.headers })).then(() => pruneAssets(html)))
          }
          return res
        } catch {
          return (await caches.match('/', MATCH)) ?? Response.error()
        }
      })(),
    )
    return
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request, MATCH)
        if (cached) return cached
        const res = await fetch(request)
        if (res.ok) event.waitUntil(caches.open(ASSETS).then((c) => c.put(request, res.clone())))
        return res
      })(),
    )
    return
  }

  event.respondWith(
    (async () => {
      const cached = await caches.match(request, MATCH)
      const network = fetch(request)
        .then(async (res) => {
          if (res.ok) await (await caches.open(SHELL)).put(request, res.clone())
          return res
        })
        .catch(() => cached ?? Response.error())
      if (cached) {
        event.waitUntil(network)
        return cached
      }
      return network
    })(),
  )
})
