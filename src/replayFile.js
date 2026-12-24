// A finished game as one animated SVG. It plays in any browser, with no app and no script.
import { Game } from './engine/game.js'

const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
const SIZE = 60

const pieces = fen => fen.split(' ')[0].split('/').flatMap((row, r) => {
  let f = 0
  return [...row].flatMap(c => {
    if (/\d/.test(c)) { f += Number(c); return [] }
    const white = c === c.toUpperCase()
    const x = f++ * SIZE + SIZE / 2, y = r * SIZE + 46
    // the text selector keeps phones from drawing the pawn as an emoji
    return `<text x="${x}" y="${y}" class="${white ? 'w' : 'b'}">${GLYPH[c.toLowerCase()]}\uFE0E</text>`
  })
}).join('')

export function replaySvg(pgn, seconds = 1) {
  const game = Game.fromPgn(pgn)
  const fens = [game.startFen, ...game.history.map(h => h.fen)]
  const total = fens.length * seconds
  const squares = Array.from({ length: 64 }, (_, i) => `<rect x="${(i % 8) * SIZE}" y="${Math.floor(i / 8) * SIZE}" width="${SIZE}" height="${SIZE}" fill="${(i + Math.floor(i / 8)) % 2 ? '#769656' : '#eeeed2'}"/>`).join('')
  const frames = fens.map((fen, i) => `<g class="frame" style="animation-delay:${i * seconds}s">${pieces(fen)}</g>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" width="480" height="480">
<style>text{font-size:46px;text-anchor:middle;paint-order:stroke;stroke-width:2}.w{fill:#fff;stroke:#222}.b{fill:#222;stroke:#ddd}
.frame{opacity:0;animation:show ${total}s step-end infinite}@keyframes show{0%{opacity:1}${100 / fens.length}%{opacity:0}}</style>${squares}${frames}</svg>`
}
