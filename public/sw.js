/* Knightfall service worker: makes the app work offline.
   The build step (scripts/pwa.js) fills in the version and the list of files to precache. */
const VERSION = '__SW_VERSION__'
const PRECACHE = '__PRECACHE_LIST__'.startsWith('__') ? [] : JSON.parse('__PRECACHE_LIST__')
const CACHE = 'knightfall-' + VERSION
const NAVIGATION_TIMEOUT = 3000
// Servers often send a Vary header, and a script request carries headers that the install-time
// request did not. The files are fingerprinted, so any saved copy of a URL is the right one.
const MATCH = { ignoreVary: true }

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(PRECACHE)).then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(names.filter(n => n.startsWith('knightfall-') && n !== CACHE).map(n => caches.delete(n))))
      .then(() => self.clients.claim()),
  )
})

// Pages: try the network first so updates arrive, but fall back to the saved app shell when
// the network is down or slow.
function navigate(request) {
  const saved = () => caches.match('/index.html', MATCH).then(r => r || caches.match('/', MATCH))
  const path = new URL(request.url).pathname
  const network = fetch(request).then(res => {
    // only the app's own page may replace the saved shell, and it is copied before anyone reads it
    if (res.ok && (path === '/' || path === '/index.html')) {
      const copy = res.clone()
      caches.open(CACHE).then(c => c.put('/index.html', copy))
    }
    return res
  })
  const timeout = new Promise((resolve, reject) => setTimeout(() => reject(new Error('timeout')), NAVIGATION_TIMEOUT))
  return Promise.race([network, timeout]).catch(() => saved().then(r => r || network))
}

// Everything else: files are fingerprinted by the build, so a saved copy is always right.
function asset(request) {
  return caches.match(request, MATCH).then(hit => {
    if (hit) return hit
    return fetch(request).then(res => {
      if (res.ok && res.type === 'basic') {
        const copy = res.clone()
        caches.open(CACHE).then(c => c.put(request, copy))
      }
      return res
    })
  })
}

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET') return
  if (new URL(request.url).origin !== self.location.origin) return
  event.respondWith(request.mode === 'navigate' ? navigate(request) : asset(request))
})
