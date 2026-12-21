// Build step for the service worker: after Vite has written dist/, list every file the app
// needs offline and write that list (and a version that changes when any of it changes) into
// dist/sw.js. Plain Node, no dependencies.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const SKIP = new Set(['/sw.js', '/og.png', '/robots.txt'])

export function listFiles(dir) {
  const out = []
  const walk = d => {
    for (const name of readdirSync(d)) {
      const full = join(d, name)
      if (statSync(full).isDirectory()) walk(full)
      else out.push('/' + relative(dir, full).split(sep).join('/'))
    }
  }
  walk(dir)
  return out.sort()
}

export function precacheList(files) {
  return ['/', ...files.filter(f => !SKIP.has(f))]
}

export function injectPrecache(distDir) {
  const files = listFiles(distDir)
  const list = precacheList(files)
  const hash = createHash('sha1')
  for (const f of list) if (f !== '/') hash.update(f).update(readFileSync(join(distDir, f)))
  const swPath = join(distDir, 'sw.js')
  const sw = readFileSync(swPath, 'utf8')
    .replaceAll('__SW_VERSION__', hash.digest('hex').slice(0, 10))
    .replaceAll('__PRECACHE_LIST__', JSON.stringify(list))
  writeFileSync(swPath, sw)
  return list
}
