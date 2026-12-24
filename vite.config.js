import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { injectPrecache } from './scripts/pwa.js'

import { cloudflare } from "@cloudflare/vite-plugin";

// Fills the service worker's file list once the build has written dist/.
function pwa() {
  let outDir = 'dist'
  return {
    name: 'knightfall-pwa',
    apply: 'build',
    configResolved(config) { outDir = config.build.outDir },
    closeBundle() { injectPrecache(outDir) },
  }
}

export default defineConfig({
  plugins: [react(), pwa(), cloudflare()],
  worker: { format: 'es' },
  test: { environment: 'jsdom', globals: false, setupFiles: ['./tests/setup.js'] },
})
