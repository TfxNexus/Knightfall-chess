// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import vm from 'node:vm'
import { injectPrecache, listFiles, precacheList } from '../scripts/pwa.js'

const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'))

function fakeDist(extra = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'kf-dist-'))
  mkdirSync(join(dir, 'assets'))
  writeFileSync(join(dir, 'index.html'), '<html>app</html>')
  writeFileSync(join(dir, 'assets', 'index-abc.js'), 'console.log(1)')
  writeFileSync(join(dir, 'assets', 'ai.worker-def.js'), 'worker')
  writeFileSync(join(dir, 'og.png'), 'big image')
  writeFileSync(join(dir, 'robots.txt'), 'User-agent: *')
  for (const [name, text] of Object.entries(extra)) writeFileSync(join(dir, name), text)
  copyFileSync('public/sw.js', join(dir, 'sw.js'))
  return dir
}

describe('build step', () => {
  it('lists every file with web paths, skipping the worker itself and big extras', () => {
    const dir = fakeDist()
    expect(listFiles(dir)).toEqual(['/assets/ai.worker-def.js', '/assets/index-abc.js', '/index.html', '/og.png', '/robots.txt', '/sw.js'])
    expect(precacheList(listFiles(dir))).toEqual(['/', '/assets/ai.worker-def.js', '/assets/index-abc.js', '/index.html'])
  })

  it('writes the list and a version into sw.js, and the version changes with the files', () => {
    const a = fakeDist()
    const list = injectPrecache(a)
    const swA = readFileSync(join(a, 'sw.js'), 'utf8')
    expect(list).toContain('/assets/ai.worker-def.js')
    expect(swA).not.toContain('__PRECACHE_LIST__')
    expect(swA).not.toContain('__SW_VERSION__')
    expect(swA).toContain('"/assets/index-abc.js"')

    const b = fakeDist()
    writeFileSync(join(b, 'assets', 'index-abc.js'), 'console.log(2)')
    injectPrecache(b)
    const version = s => /const VERSION = '([0-9a-f]+)'/.exec(s)[1]
    expect(version(swA)).toHaveLength(10)
    expect(version(readFileSync(join(b, 'sw.js'), 'utf8'))).not.toBe(version(swA))
  })
})

describe('manifest and icons', () => {
  const pngSize = file => {
    const buf = readFileSync(file)
    expect(buf.subarray(1, 4).toString()).toBe('PNG')
    return `${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`
  }

  it('describes an installable app', () => {
    expect(manifest.name).toBeTruthy()
    expect(manifest.short_name.length).toBeLessThanOrEqual(12)
    expect(manifest.display).toBe('standalone')
    expect(manifest.start_url).toBe('/')
    expect(manifest.scope).toBe('/')
    expect(manifest.background_color).toMatch(/^#/)
    expect(manifest.theme_color).toMatch(/^#/)
  })

  it('has real icon files of the declared sizes, including a maskable one', () => {
    expect(manifest.icons.some(i => i.purpose === 'maskable')).toBe(true)
    expect(manifest.icons.some(i => i.sizes === '192x192')).toBe(true)
    expect(manifest.icons.some(i => i.sizes === '512x512' && i.purpose === 'any')).toBe(true)
    for (const icon of manifest.icons) expect(pngSize('public' + icon.src)).toBe(icon.sizes)
    expect(pngSize('public/icons/apple-touch-icon.png')).toBe('180x180')
  })

  it('is linked from the page', () => {
    const html = readFileSync('index.html', 'utf8')
    expect(html).toContain('rel="manifest" href="/manifest.webmanifest"')
    expect(html).toContain('apple-touch-icon')
  })
})

// Runs the real sw.js in a stand-in worker scope with a small fake Cache Storage.
function loadWorker({ files = ['/', '/index.html', '/assets/app.js'], online = true } = {}) {
  const listeners = {}
  const stores = new Map()
  const network = { online, calls: [], matchOptions: [] }
  // browsers label same-origin responses 'basic'; Node's Response does not
  const mkResponse = (body, init = {}) => Object.defineProperty(new Response(body, init), 'type', { value: 'basic' })
  const store = name => {
    if (!stores.has(name)) stores.set(name, new Map())
    const m = stores.get(name)
    return {
      put: async (req, res) => { m.set(typeof req === 'string' ? req : new URL(req.url).pathname, res) },
      addAll: async urls => { for (const u of urls) m.set(u, mkResponse('cached ' + u)) },
    }
  }
  const caches = {
    open: async name => store(name),
    keys: async () => [...stores.keys()],
    delete: async name => stores.delete(name),
    match: async (req, options) => {
      network.matchOptions.push(options)
      const key = typeof req === 'string' ? req : new URL(req.url).pathname
      for (const m of stores.values()) if (m.has(key)) return m.get(key)
      return undefined
    },
  }
  const fetchFn = async req => {
    network.calls.push(req.url)
    if (!network.online) throw new TypeError('offline')
    return mkResponse('network ' + new URL(req.url).pathname)
  }
  const scope = {
    addEventListener: (type, fn) => { listeners[type] = fn },
    location: { origin: 'https://kf.test' },
    skipWaiting: async () => { scope.skipped = true },
    clients: { claim: async () => { scope.claimed = true } },
  }
  const source = readFileSync('public/sw.js', 'utf8')
    .replace("'__SW_VERSION__'", "'v1'")
    .replaceAll("'__PRECACHE_LIST__'", `'${JSON.stringify(files)}'`)
  vm.runInNewContext(source, { self: scope, caches, fetch: fetchFn, URL, Response, Promise, setTimeout, JSON, Error, TypeError })
  scope.self = scope
  const run = async (type, extra = {}) => {
    let p
    await listeners[type]({ waitUntil: x => { p = x }, respondWith: x => { p = x }, ...extra })
    return p
  }
  const request = (path, mode = 'cors', method = 'GET', origin = 'https://kf.test') =>
    ({ url: origin + path, mode, method })
  return { scope, stores, network, run, request, caches }
}

describe('service worker', () => {
  it('precaches the app on install and takes over straight away', async () => {
    const w = loadWorker()
    await w.run('install')
    expect([...w.stores.get('knightfall-v1').keys()]).toEqual(['/', '/index.html', '/assets/app.js'])
    expect(w.scope.skipped).toBe(true)
  })

  it('removes caches from older versions when it activates', async () => {
    const w = loadWorker()
    await w.caches.open('knightfall-old')
    await w.caches.open('someone-elses-cache')
    await w.run('install')
    await w.run('activate')
    expect([...w.stores.keys()].sort()).toEqual(['knightfall-v1', 'someone-elses-cache'])
    expect(w.scope.claimed).toBe(true)
  })

  it('serves saved files without touching the network', async () => {
    const w = loadWorker()
    await w.run('install')
    const res = await w.run('fetch', { request: w.request('/assets/app.js') })
    expect(await res.text()).toBe('cached /assets/app.js')
    expect(w.network.calls).toEqual([])
  })

  it('opens the saved app shell for any page when offline', async () => {
    const w = loadWorker()
    await w.run('install')
    w.network.online = false
    const res = await w.run('fetch', { request: w.request('/', 'navigate') })
    expect(await res.text()).toBe('cached /index.html')
  })

  it('ignores Vary headers when looking up saved files, so script requests still hit the cache', async () => {
    const w = loadWorker()
    await w.run('install')
    await w.run('fetch', { request: w.request('/assets/app.js') })
    w.network.online = false
    await w.run('fetch', { request: w.request('/', 'navigate') })
    expect(w.network.matchOptions.length).toBeGreaterThan(0)
    for (const o of w.network.matchOptions) expect(o).toEqual({ ignoreVary: true })
  })

  it('prefers the network for pages so updates arrive', async () => {
    const w = loadWorker()
    await w.run('install')
    const res = await w.run('fetch', { request: w.request('/', 'navigate') })
    expect(await res.text()).toBe('network /')
  })

  it('saves files it did not know about for next time', async () => {
    const w = loadWorker({ files: ['/', '/index.html'] })
    await w.run('install')
    await w.run('fetch', { request: w.request('/assets/late.js') })
    w.network.online = false
    const res = await w.run('fetch', { request: w.request('/assets/late.js') })
    expect(await res.text()).toBe('network /assets/late.js')
  })

  it('ignores posts and other sites', async () => {
    for (const request of [loadWorker().request('/x', 'cors', 'POST'), loadWorker().request('/x', 'cors', 'GET', 'https://other.test')]) {
      const w = loadWorker()
      await w.run('install')
      let handled = false
      await w.run('fetch', { request, respondWith: () => { handled = true } })
      expect(handled).toBe(false)
    }
  })
})
