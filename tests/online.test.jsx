import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, act as flush } from '@testing-library/react'
import { act, clockView, flagFall, newRoom, takeSeat } from '../src/online/room.js'
import { OnlineGame } from '../src/online/OnlineGame.jsx'
import { playMove } from './helpers.js'

const full = () => takeSeat(takeSeat(newRoom(), 'alice').room, 'bob').room

afterEach(() => { vi.unstubAllGlobals(); localStorage.clear() })

describe('a player who disconnects', () => {
  it('does not stop the other player moving or resigning', () => {
    let socket
    vi.stubGlobal('WebSocket', class {
      constructor() { socket = this }
      send() {}
      close() {}
    })
    render(<OnlineGame server="ws://test" room="abcdefabcdef" />)
    flush(() => socket.onmessage({ data: JSON.stringify({ type: 'state', color: 'w', moves: ['e2e4', 'e7e5'], resigned: null, seated: true, opponent: false }) }))
    expect(screen.getByText(/Your move\. Your opponent has disconnected/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Resign' }).disabled).toBe(false)
  })
})

describe('a finished online game', () => {
  it('opens a result window with rating change and next steps', () => {
    let socket
    vi.stubGlobal('WebSocket', class {
      constructor() { socket = this }
      send() {}
      close() {}
    })
    render(<OnlineGame server="ws://test" room="abcdefabcdef" />)
    flush(() => socket.onmessage({ data: JSON.stringify({ type: 'state', color: 'w', round: 0, moves: ['e2e4', 'e7e5'], resigned: 'b', seated: true, opponent: true, rating: { w: { now: 1216, delta: 16 } } }) }))
    expect(screen.getByRole('heading', { name: 'You won' })).toBeTruthy()
    expect(screen.getByText('1216')).toBeTruthy()
    for (const name of ['Rematch', 'Game review', 'Analysis']) expect(screen.getByRole('button', { name })).toBeTruthy()
  })
})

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

describe('online clocks', () => {
  const move = (room, color, uci, now) => act(room, color, { type: 'move', uci }, now).room

  it('starts after the first move, charges the mover and adds the increment', () => {
    let room = { ...full(), tc: 'bullet-1-1' }
    room = move(room, 'w', 'e2e4', 1000)
    expect(clockView(room, 1000)).toEqual({ clock: { w: 60000, b: 60000 }, running: 'b' })
    room = move(room, 'b', 'e7e5', 6000)
    expect(clockView(room, 8000)).toEqual({ clock: { w: 58000, b: 56000 }, running: 'w' })
  })

  it('flags the side that runs out and ignores a late move', () => {
    let room = move({ ...full(), tc: 'bullet-1' }, 'w', 'e2e4', 1000)
    room = move(room, 'b', 'e7e5', 2000) // both have moved, so running out now loses
    expect(flagFall(room, 61999)).toBe(room)
    const late = act(room, 'w', { type: 'move', uci: 'd2d4' }, 62000).room
    expect(late).toMatchObject({ flagged: 'w', moves: ['e2e4', 'e7e5'], since: null })
    expect(act(late, 'w', { type: 'move', uci: 'd2d4' }).error).toBe('The game is over')
  })

  it('lets only the host pick the time, and only before a friend joins', () => {
    const alone = takeSeat(newRoom(), 'alice').room
    expect(act(alone, 'w', { type: 'tc', id: 'bullet-1' }).room.tc).toBe('bullet-1')
    expect(act(full(), 'w', { type: 'tc', id: 'bullet-1' }).error).toBe('The time control is locked')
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
