// Words for the game review: move quality labels, the marks shown in the move list and the note
// about the move on the board.
export const LABEL = { best: 'Best', good: 'Good', inaccuracy: 'Inaccuracy', mistake: 'Mistake', blunder: 'Blunder' }
const MARK = { inaccuracy: '?!', mistake: '?', blunder: '??' }
export const reviewMark = cls => MARK[cls] || null
export const reviewLabel = cls => LABEL[cls]

const article = word => (/^[aeiou]/i.test(word) ? 'an' : 'a')

// The line below the graph about the move on the board, for example "Qxd5 is a mistake. Best was Nf3."
export function reviewNote(result, shownPly) {
  const m = result && shownPly > 0 ? result.moves[shownPly - 1] : null
  if (!m) return ''
  const label = LABEL[m.cls].toLowerCase()
  const better = m.bestSan ? ` Best was ${m.bestSan}.` : ''
  return m.cls === 'best' ? `${m.san} is the best move.` : `${m.san} is ${article(label)} ${label}.${m.cls === 'good' ? '' : better}`
}

