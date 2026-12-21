import { fireEvent } from '@testing-library/react'

// Plays a move on the rendered board (White at the bottom) by clicking the two squares.
// jsdom has no layout, so the board is given a fixed 800px square.
export function playMove(container, from, to) {
  const board = container.querySelector('.kf-board')
  board.getBoundingClientRect = () => ({ left: 0, top: 0, right: 800, bottom: 800, width: 800, height: 800 })
  board.setPointerCapture = () => {}
  const at = name => ({ clientX: (name.charCodeAt(0) - 97 + 0.5) * 100, clientY: (8 - Number(name[1]) + 0.5) * 100 })
  const press = (type, name) => fireEvent[type](board, { ...at(name), button: 0, pointerId: 1 })
  press('pointerDown', from)
  press('pointerUp', from)
  press('pointerDown', to)
  press('pointerUp', to)
}
