import { describe, it, expect } from 'vitest'
import { replaySvg } from '../src/replayFile.js'

describe('replay file', () => {
  it('has one frame for the start and one for each move', () => {
    const svg = replaySvg('1. e4 e5 2. Nf3')
    expect(svg.match(/class="frame"/g)).toHaveLength(4)
    expect(svg).not.toContain('<script')
  })
})
