// Runs the search off the main thread so the board never freezes while the computer thinks.
import { createSearcher } from './search.js'
import { handleRequest } from './request.js'

const searcher = createSearcher()

self.onmessage = e => {
  const { id } = e.data
  try {
    self.postMessage({ id, ...handleRequest(searcher, e.data, progress => self.postMessage({ id, progress })) })
  } catch (err) {
    self.postMessage({ id, error: String((err && err.message) || err) })
  }
}
