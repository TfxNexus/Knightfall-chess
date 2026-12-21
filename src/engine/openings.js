import { START_FEN } from './constants.js'
import { Game } from './game.js'

// A small built-in ECO table: [eco, name, moves in SAN]. Lines are matched by position,
// not by move order, so transpositions are recognised too.
export const OPENINGS = [
  ['B00', "King's Pawn Game", 'e4'],
  ['B00', 'Nimzowitsch Defense', 'e4 Nc6'],
  ['B00', "Owen's Defense", 'e4 b6'],
  ['B01', 'Scandinavian Defense', 'e4 d5'],
  ['B01', 'Scandinavian Defense: Main Line', 'e4 d5 exd5 Qxd5'],
  ['B02', "Alekhine's Defense", 'e4 Nf6'],
  ['B06', 'Modern Defense', 'e4 g6'],
  ['B07', 'Pirc Defense', 'e4 d6 d4 Nf6 Nc3'],
  ['B10', 'Caro-Kann Defense', 'e4 c6'],
  ['B12', 'Caro-Kann Defense: Advance Variation', 'e4 c6 d4 d5 e5'],
  ['B13', 'Caro-Kann Defense: Exchange Variation', 'e4 c6 d4 d5 exd5 cxd5'],
  ['B15', 'Caro-Kann Defense: Main Line', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4'],
  ['B20', 'Sicilian Defense', 'e4 c5'],
  ['B21', 'Sicilian Defense: Smith-Morra Gambit', 'e4 c5 d4 cxd4 c3'],
  ['B22', 'Sicilian Defense: Alapin Variation', 'e4 c5 c3'],
  ['B23', 'Sicilian Defense: Closed', 'e4 c5 Nc3'],
  ['B27', 'Sicilian Defense: Open', 'e4 c5 Nf3'],
  ['B30', 'Sicilian Defense: Old Sicilian', 'e4 c5 Nf3 Nc6'],
  ['B31', 'Sicilian Defense: Rossolimo Variation', 'e4 c5 Nf3 Nc6 Bb5'],
  ['B33', 'Sicilian Defense: Sveshnikov Variation', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5'],
  ['B40', 'Sicilian Defense: French Variation', 'e4 c5 Nf3 e6'],
  ['B50', 'Sicilian Defense: Modern Variations', 'e4 c5 Nf3 d6'],
  ['B70', 'Sicilian Defense: Dragon Variation', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6'],
  ['B80', 'Sicilian Defense: Scheveningen Variation', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6'],
  ['B90', 'Sicilian Defense: Najdorf Variation', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6'],
  ['C00', 'French Defense', 'e4 e6'],
  ['C01', 'French Defense: Exchange Variation', 'e4 e6 d4 d5 exd5'],
  ['C02', 'French Defense: Advance Variation', 'e4 e6 d4 d5 e5'],
  ['C03', 'French Defense: Tarrasch Variation', 'e4 e6 d4 d5 Nd2'],
  ['C10', 'French Defense: Rubinstein Variation', 'e4 e6 d4 d5 Nc3 dxe4'],
  ['C11', 'French Defense: Classical Variation', 'e4 e6 d4 d5 Nc3 Nf6'],
  ['C15', 'French Defense: Winawer Variation', 'e4 e6 d4 d5 Nc3 Bb4'],
  ['C20', "King's Pawn Game: Open Game", 'e4 e5'],
  ['C21', 'Danish Gambit', 'e4 e5 d4 exd4 c3'],
  ['C23', "Bishop's Opening", 'e4 e5 Bc4'],
  ['C25', 'Vienna Game', 'e4 e5 Nc3'],
  ['C30', "King's Gambit", 'e4 e5 f4'],
  ['C30', "King's Gambit Declined", 'e4 e5 f4 Bc5'],
  ['C33', "King's Gambit Accepted", 'e4 e5 f4 exf4'],
  ['C40', "King's Knight Opening", 'e4 e5 Nf3'],
  ['C40', 'Latvian Gambit', 'e4 e5 Nf3 f5'],
  ['C41', 'Philidor Defense', 'e4 e5 Nf3 d6'],
  ['C42', "Petrov's Defense", 'e4 e5 Nf3 Nf6'],
  ['C44', 'Scotch Game', 'e4 e5 Nf3 Nc6 d4'],
  ['C44', 'Scotch Gambit', 'e4 e5 Nf3 Nc6 d4 exd4 Bc4'],
  ['C45', 'Scotch Game: Main Line', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4'],
  ['C46', 'Three Knights Game', 'e4 e5 Nf3 Nc6 Nc3'],
  ['C47', 'Four Knights Game', 'e4 e5 Nf3 Nc6 Nc3 Nf6'],
  ['C48', 'Four Knights Game: Spanish Variation', 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5'],
  ['C50', 'Italian Game', 'e4 e5 Nf3 Nc6 Bc4'],
  ['C51', 'Evans Gambit', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4'],
  ['C53', 'Italian Game: Giuoco Piano', 'e4 e5 Nf3 Nc6 Bc4 Bc5'],
  ['C55', 'Italian Game: Two Knights Defense', 'e4 e5 Nf3 Nc6 Bc4 Nf6'],
  ['C57', 'Fried Liver Attack', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7'],
  ['C60', 'Ruy Lopez', 'e4 e5 Nf3 Nc6 Bb5'],
  ['C62', 'Ruy Lopez: Steinitz Defense', 'e4 e5 Nf3 Nc6 Bb5 d6'],
  ['C63', 'Ruy Lopez: Schliemann Defense', 'e4 e5 Nf3 Nc6 Bb5 f5'],
  ['C65', 'Ruy Lopez: Berlin Defense', 'e4 e5 Nf3 Nc6 Bb5 Nf6'],
  ['C68', 'Ruy Lopez: Exchange Variation', 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6'],
  ['C70', 'Ruy Lopez: Morphy Defense', 'e4 e5 Nf3 Nc6 Bb5 a6'],
  ['C80', 'Ruy Lopez: Open Variation', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4'],
  ['C84', 'Ruy Lopez: Closed Variation', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7'],
  ['A00', "Grob's Attack", 'g4'],
  ['A00', 'Polish Opening', 'b4'],
  ['A01', 'Nimzo-Larsen Attack', 'b3'],
  ['A02', "Bird's Opening", 'f4'],
  ['A04', 'Reti Opening', 'Nf3'],
  ['A07', "King's Indian Attack", 'Nf3 d5 g3'],
  ['A10', 'English Opening', 'c4'],
  ['A16', 'English Opening: Anglo-Indian Defense', 'c4 Nf6'],
  ['A20', 'English Opening: Reversed Sicilian', 'c4 e5'],
  ['A30', 'English Opening: Symmetrical Variation', 'c4 c5'],
  ['A40', "Queen's Pawn Game", 'd4'],
  ['A43', 'Old Benoni Defense', 'd4 c5'],
  ['A45', 'Indian Defense', 'd4 Nf6'],
  ['A45', 'Trompowsky Attack', 'd4 Nf6 Bg5'],
  ['A51', 'Budapest Gambit', 'd4 Nf6 c4 e5'],
  ['A57', 'Benko Gambit', 'd4 Nf6 c4 c5 d5 b5'],
  ['A60', 'Benoni Defense', 'd4 Nf6 c4 c5 d5 e6'],
  ['A80', 'Dutch Defense', 'd4 f5'],
  ['D00', "Queen's Pawn Game: Mason Variation", 'd4 d5'],
  ['D00', 'London System', 'd4 d5 Bf4'],
  ['D05', 'Colle System', 'd4 d5 Nf3 Nf6 e3'],
  ['D06', "Queen's Gambit", 'd4 d5 c4'],
  ['D10', 'Slav Defense', 'd4 d5 c4 c6'],
  ['D15', 'Slav Defense: Three Knights Variation', 'd4 d5 c4 c6 Nf3 Nf6 Nc3'],
  ['D20', "Queen's Gambit Accepted", 'd4 d5 c4 dxc4'],
  ['D30', "Queen's Gambit Declined", 'd4 d5 c4 e6'],
  ['D35', "Queen's Gambit Declined: Exchange Variation", 'd4 d5 c4 e6 Nc3 Nf6 cxd5'],
  ['D43', 'Semi-Slav Defense', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6'],
  ['D80', 'Grunfeld Defense', 'd4 Nf6 c4 g6 Nc3 d5'],
  ['E00', 'Catalan Opening', 'd4 Nf6 c4 e6 g3'],
  ['E12', "Queen's Indian Defense", 'd4 Nf6 c4 e6 Nf3 b6'],
  ['E20', 'Nimzo-Indian Defense', 'd4 Nf6 c4 e6 Nc3 Bb4'],
  ['E60', "King's Indian Defense", 'd4 Nf6 c4 g6'],
  ['E70', "King's Indian Defense: Normal Variation", 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6'],
]

// Position key: piece placement, side to move and castling rights. Move counters and the
// en passant square are left out so the same position always gets the same key.
const keyOf = fen => fen.split(' ').slice(0, 3).join(' ')

let index = null

function buildIndex() {
  const map = new Map()
  for (const [eco, name, line] of OPENINGS) {
    const g = new Game()
    for (const san of line.split(' ')) {
      if (!g.playSan(san)) throw new Error(`Illegal move ${san} in opening ${eco} ${name}`)
    }
    map.set(keyOf(g.fen), { eco, name })
  }
  return map
}

export function openingIndex() {
  if (!index) index = buildIndex()
  return index
}

// The most recent named position in a game that started from the normal start position.
// `history` is a list of game history entries ({ fen, ... }), in order.
export function openingFor(startFen, history) {
  if (startFen !== START_FEN || !history.length) return null
  const map = openingIndex()
  // Book theory is short, so there is no point scanning deep into a long game.
  for (let i = Math.min(history.length, 40) - 1; i >= 0; i--) {
    const hit = map.get(keyOf(history[i].fen))
    if (hit) return hit
  }
  return null
}
