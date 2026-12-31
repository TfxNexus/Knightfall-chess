import { createSearcher } from './engine/search.js'
import { handleRequest } from './engine/request.js'

// Talks to the search worker. If workers are not available (old browser, odd bundler setup)
// it quietly falls back to searching on the main thread.
export class AiClient {
  constructor() {
    this.nextId = 1
    this.pending = new Map()
    this.worker = null
    this.local = null
    try {
      this.worker = new Worker(new URL('./engine/ai.worker.js', import.meta.url), { type: 'module' })
      this.worker.onmessage = e => {
        const { id, error, progress, ...rest } = e.data
        const p = this.pending.get(id)
        if (!p) return
        if (progress) { p.onProgress?.(progress); return }
        this.pending.delete(id)
        if (error) p.reject(new Error(error)); else p.resolve(rest)
      }
      this.worker.onerror = () => this.fallBack()
    } catch {
      this.fallBack()
    }
  }

  fallBack() {
    if (this.worker) { this.worker.terminate(); this.worker = null }
    this.local = this.local || createSearcher()
    // re-run anything that was waiting on the dead worker
    const waiting = [...this.pending.entries()]
    this.pending.clear()
    for (const [, p] of waiting) this.runLocal(p.data, p)
  }

  runLocal(data, p) {
    setTimeout(() => {
      try { p.resolve(handleRequest(this.local, data, p.onProgress)) } catch (err) { p.reject(err) }
    }, 20)
  }

  request(data, onProgress) {
    return new Promise((resolve, reject) => {
      const p = { resolve, reject, data, onProgress }
      if (this.worker) {
        const id = this.nextId++
        this.pending.set(id, p)
        this.worker.postMessage({ id, ...data })
      } else {
        this.local = this.local || createSearcher()
        this.runLocal(data, p)
      }
    })
  }

  terminate() {
    if (this.worker) this.worker.terminate()
    this.pending.clear()
  }
}
