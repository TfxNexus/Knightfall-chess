// Turns text typed by a person ("e4", "nf3", "O-O", "exd5", "e7e8q") into a legal move.
// Pure engine code: it only needs a Position.
import { F_PROMO } from './constants.js'
import { moveToSan, moveToUci } from './san.js'

const PIECES = 'NBRQK'
const OTHER_CASE = { n: 'N', r: 'R', q: 'Q', k: 'K' }

// Capture and promotion marks are optional when typing, so compare without them.
const key = san => san.replace(/[x=+#]/g, '')

const fail = (error, message, options) => ({ error, message, options })

// Returns { move } for a match, or { error, message, options? } where error is one of
// 'empty', 'illegal', 'ambiguous' or 'promotion'.
export function parseTypedMove(pos, text) {
  const raw = (text || '').trim()
  if (!raw) return fail('empty', 'Type a move such as e4 or Nf3')
  const legal = pos.legalMoves()
  const entries = legal.map(m => ({ m, san: moveToSan(pos, m, legal) }))
  const typed = raw.replace(/[+#!?\s]/g, '').replace(/0/g, 'O')

  // castling: O-O, o-o, 0-0, O-O-O
  if (/^o-o(-o)?$/i.test(typed)) {
    const want = typed.toUpperCase()
    const hit = entries.find(e => e.san.replace(/[+#]/g, '') === want)
    return hit ? { move: hit.m } : fail('illegal', 'You cannot castle right now')
  }

  // coordinate notation: e2e4, e7e8q
  // (long forms with a dash or capture mark, such as e2-e4 or e4xd5, are read the same way)
  const uci = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/i.exec(typed.replace(/[x:-]/gi, ''))
  if (uci) {
    const want = (uci[1] + uci[2]).toLowerCase()
    const promo = uci[3] ? uci[3].toLowerCase() : ''
    const hits = legal.filter(m => moveToUci(m).startsWith(want))
    if (!hits.length) return fail('illegal', `${raw} is not a legal move here`)
    const exact = hits.find(m => moveToUci(m) === want + promo)
    if (exact) return { move: exact }
    return fail('promotion', `Add the promotion piece, for example ${want}q`)
  }

  const flat = key(typed).replace(/-/g, '')
  // Spelling variants to try, most literal first: "nf3" -> "Nf3", "E4" -> "e4", "bc4" -> "Bc4".
  const variants = [flat]
  const first = flat[0]
  if (OTHER_CASE[first]) variants.push(OTHER_CASE[first] + flat.slice(1))
  if (/[A-H]/.test(first) && first !== 'B') variants.push(first.toLowerCase() + flat.slice(1))
  if (first === 'B') variants.push('b' + flat.slice(1))
  if (first === 'b') variants.push('B' + flat.slice(1))
  // promotion letters are accepted in lower case: "e8q" -> "e8Q"
  // all caps is fine too: "NF3" -> "Nf3"
  for (const v of [...variants]) variants.push(v[0] + v.slice(1).toLowerCase())
  const withPromo = variants.map(v => v.replace(/([a-h][18])([qrbn])$/, (_, sq, p) => sq + p.toUpperCase()))
  const candidates = [...new Set([...variants, ...withPromo])]

  for (const c of candidates) {
    const hit = entries.find(e => key(e.san) === c)
    if (hit) return { move: hit.m }
  }

  // pieces may leave out the disambiguation, or add more than needed ("Rd1", "Ngf3")
  for (const c of candidates) {
    const m = /^([NBRQK])([a-h]?[1-8]?)([a-h][1-8])$/.exec(c)
    if (!m) continue
    const [, letter, dis, dest] = m
    const hits = entries.filter(e => key(e.san)[0] === letter && !(e.m.flags & F_PROMO) && moveToUci(e.m).slice(2, 4) === dest && moveToUci(e.m).slice(0, 2).includes(dis || ''))
    if (hits.length === 1) return { move: hits[0].m }
    if (hits.length > 1) {
      const options = hits.map(h => h.san)
      return fail('ambiguous', `More than one piece can do that. Try ${options.join(' or ')}`, options)
    }
  }

  // a pawn reaching the last rank needs to say what it becomes
  for (const c of candidates) {
    const hit = entries.find(e => (e.m.flags & F_PROMO) && key(e.san).slice(0, -1) === c)
    if (hit) return fail('promotion', `Add the promotion piece, for example ${raw.replace(/[=a-z]$/i, '')}=Q`)
  }

  return fail('illegal', `${raw} is not a legal move here`)
}
