import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

// jsdom has no PointerEvent, so give it one that keeps clientX, clientY and button
if (typeof window !== 'undefined' && !window.PointerEvent) {
  window.PointerEvent = class extends MouseEvent {
    constructor(type, init = {}) { super(type, init); this.pointerId = init.pointerId }
  }
}

afterEach(() => cleanup())

afterEach(() => { if (typeof window !== 'undefined') { window.history.replaceState(null, '', '/'); sessionStorage.clear() } })
