import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, act as flush } from '@testing-library/react'
import { act, newRoom, takeSeat } from '../src/online/room.js'
import { OnlineGame } from '../src/online/OnlineGame.jsx'
import { playMove } from './helpers.js'

const full = () => takeSeat(takeSeat(newRoom(), 'alice').room, 'bob').room

afterEach(() => { vi.unstubAllGlobals(); localStorage.clear() })

describe('online room rules', () => {
  it('seats two players, gives a returning one the same seat and turns away a third', () => {
    const room = full()
    expect(takeSeat(room, 'alice').color).toBe('w')
    expect(takeSeat(room, 'bob').color).toBe('b')
    expect(takeSeat(room, 'carol').color).toBeNull()
  })

  it('accepts only legal moves from the side to move', () => {
    const room = full()
    expect(act(room, 'b', { type: 'move', uci: 'e7e5' }).error).toBe('Not your turn')
    expect(act(room, 'w', { type: 'move', uci: 'e2e5' }).error).toBe('Illegal move')
    expect(act(room, 'w', { type: 'move', uci: 'e2e4' }).room.moves).toEqual(['e2e4'])
    expect(act(takeSeat(newRoom(), 'alice').room, 'w', { type: 'move', uci: 'e2e4' }).error).toBe('Waiting for an opponent')
  })

  it('stops after mate or resignation', () => {
    let room = full()
    for (const [c, uci] of [['w', 'f2f3'], ['b', 'e7e5'], ['w', 'g2g4'], ['b', 'd8h4']]) room = act(room, c, { type: 'move', uci }).room
    expect(act(room, 'w', { type: 'resign' }).error).toBe('The game is over')
    const resigned = act(full(), 'b', { type: 'resign' }).room
    expect(act(resigned, 'w', { type: 'move', uci: 'e2e4' }).error).toBe('The game is over')
  })
})

describe('online game screen', () => {
  it('joins, then sends the move played on the board', () => {
    const sent = []
    let socket
    vi.stubGlobal('WebSocket', class {
      constructor() { socket = this }
      send(data) { sent.push(JSON.parse(data)) }
      close() {}
    })
    const { container } = render(<OnlineGame server="ws://test" room="abcdefabcdef" />)
    flush(() => socket.onopen())
    expect(sent[0].type).toBe('join')
    flush(() => socket.onmessage({ data: JSON.stringify({ type: 'state', color: 'w', moves: [], resigned: null, opponent: true }) }))
    expect(screen.getByRole('status')).toHaveTextContent('You are White. Your move.')
    playMove(container, 'e2', 'e4')
    expect(sent[1]).toEqual({ type: 'move', uci: 'e2e4' })
  })
})
