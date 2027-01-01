// The production build prepends revision and [relative path, SRI] pairs.
const scope = self.registration.scope
const prefix = 'ink-rivals:' + new URL(scope).pathname + ':'
const cacheId = prefix + revision
const owns = key => key.startsWith(prefix) && /^[a-f0-9]{64}$/.test(key.slice(prefix.length))
const shell = new URL('index.html', scope).href
const files = new Map(assets.map(([path, hash]) => [new URL(path, scope).href, hash]))

async function valid(response, integrity) {
  if (!response || response.status !== 200) return false
  const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer())
  return 'sha256-' + btoa(String.fromCharCode(...new Uint8Array(digest))) === integrity
}

async function download(url, integrity) {
  // A partial deploy, HTML error page or stale CDN response must fail installation.
  const response = await fetch(url, {integrity, cache:'no-cache', redirect:'error', priority:'low'})
  if (response.status !== 200) throw new Error('Incomplete game file')
  return response
}

async function prepare() {
  const cache = await caches.open(cacheId)
  const previous = (await caches.keys()).filter(key => owns(key) && key !== cacheId)
  // Bound network pressure and reuse unchanged audio, even across shell updates.
  for (const [url, integrity] of files) {
    if (await valid(await cache.match(url), integrity)) continue
    let copy
    for (const cacheName of previous) {
      const hit = await caches.match(url, {cacheName})
      if (await valid(hit, integrity)) { copy = hit; break }
    }
    await cache.put(url, copy || await download(url, integrity))
  }
  if (!await complete()) throw new Error('Incomplete offline game')
}

async function complete(verify = false) {
  const cache = await caches.open(cacheId)
  const keys = new Set((await cache.keys()).map(r => r.url))
  for (const [url, integrity] of files) {
    if (!keys.has(url) || (verify && !await valid(await cache.match(url), integrity))) return false
  }
  return true
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    // A rollback may target the revision still serving open tabs.
    const existing = await caches.has(cacheId)
    try { await prepare() }
    catch (error) {
      if (!existing) await caches.delete(cacheId)
      throw error
    }
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    if (!await complete()) return
    for (const key of await caches.keys()) {
      if (owns(key) && key !== cacheId) await caches.delete(key)
    }
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || request.headers.has('range')) return
  const url = new URL(request.url)
  if (!url.href.startsWith(scope)) return
  url.search = url.hash = ''
  const entry = url.href === scope || url.href === shell
  if (entry && request.mode !== 'navigate') return
  const key = entry ? shell : url.href
  const integrity = files.get(key)
  if (!integrity) return
  // A deployment can replace even unversioned public URLs. Pin them too.
  event.respondWith((async () => {
    const cache = await caches.open(cacheId)
    const hit = await cache.match(key)
    if (hit) return hit
    const response = await download(key, integrity)
    await cache.put(key, response.clone()).catch(() => {})
    return response
  })())
})

async function answer(action, client) {
  if (!client?.url.startsWith(scope)) return 'error'
  if (action === 'status' || action === 'verify') return await complete(action === 'verify') ? 'ready' : 'incomplete'
  if (action === 'repair') { await prepare(); return 'ready' }
  if (action !== 'apply') return 'error'
  // Only an explicit choice in the last game window may accelerate activation.
  if (!await complete(true)) return 'incomplete'
  const windows = await self.clients.matchAll({type:'window', includeUncontrolled:true})
  if (windows.some(w => w.url.startsWith(scope) && w.id !== client.id)) return 'tabs'
  await self.skipWaiting()
  return 'applying'
}

self.addEventListener('message', event => {
  const port = event.ports[0]
  if (port) event.waitUntil(answer(event.data, event.source).catch(() => 'error').then(result => port.postMessage(result)))
})
