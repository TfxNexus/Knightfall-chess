// Positions that each show one idea of the evaluation. `part` is the idea, as named by `explain`.
export const EXAMPLES = [
  { id: 'rim', part: 'placement', name: 'Knights on the rim', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/4P3/N6N/PPPP1PPP/R1BQKB1R w KQkq - 0 1', hint: 'Move the white knights from a3 and h3 to c3 and f3. The two sides become equal.' },
  { id: 'rook', part: 'rooks', name: 'A rook on an open file', fen: 'r4rk1/pp3ppp/2p5/8/8/2P5/PP3PPP/3R1RK1 w - - 0 1', hint: 'Move the rook from d1 to b1, behind its own pawn. The rook bonus disappears.' },
  { id: 'king', part: 'king', name: 'A king with no shelter', fen: 'r1bq1rk1/ppp2ppp/2np1n2/4p3/4PPPP/2NP1N2/PPPQ4/R1B2RK1 w - - 0 1', hint: 'Move the pawns on g4 and h4 back to g2 and h2, in front of the king.' },
  { id: 'passed', part: 'pawns', name: 'A passed pawn', fen: '8/5kpp/2P5/8/8/8/5KP1/8 w - - 0 1', hint: 'Add a black pawn on c7. The white pawn can be stopped, so most of its bonus goes.' },
  { id: 'pair', part: 'bishops', name: 'Two bishops', fen: '2n1kb2/pppp1ppp/8/8/8/8/PPPP1PPP/2B1KB2 w - - 0 1', hint: 'Swap one white bishop for a knight. The pair bonus needs both.' },
  { id: 'chase', part: 'chase', name: 'Chasing a bare king', fen: '7k/8/5K2/8/8/8/8/R7 w - - 0 1', hint: 'Move the black king to d4. Mate happens at the edge, so the engine likes this less.' },
]
