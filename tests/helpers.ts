import { applyAction, newGame } from '../src/engine/gameState';
import { parseSquare as s } from '../src/engine/chessEngine';
import type { Ability, Color, GameSetup, GameState, ModeId, Piece, PieceType } from '../src/engine/gameTypes';

/** play(state, 'e2e4', 'e7e5') */
export const play = (state: GameState, ...moves: string[]) =>
  moves.reduce((st, m) => applyAction(st, { kind: 'move', from: s(m.slice(0, 2)), to: s(m.slice(2, 4)), promotion: m[4] as never }), state);

/** A game with only the listed pieces, e.g. "wKe1". Upper-case letter is the piece type. */
export function custom(mode: ModeId, pieces: string[], turn: Color = 'w', setup: GameSetup = {}): GameState {
  const state = newGame(mode, { seed: 5, ...setup });
  state.pos.board = Array(64).fill(null);
  state.pos.turn = turn;
  for (const code of pieces) {
    const square = s(code.slice(2, 4));
    const type = code[1].toLowerCase() as PieceType;
    const piece: Piece = { id: code, color: code[0] as Color, type, moved: true, abilities: code.slice(5).split('') as Ability[] };
    state.pos.board[square] = piece;
  }
  state.repetition = [];
  return state;
}
