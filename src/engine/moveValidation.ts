/** Legality: castling, applying moves to a position, and king safety. */
import { inCheck, isAttacked, other, passable, pseudoMoves, rankOf, sq, towerAt } from './chessEngine';
import type { Color, Move, Position, Square } from './gameTypes';

function castlingMoves(pos: Position, color: Color): Move[] {
  const rank = color === 'w' ? 0 : 7;
  const from = sq(4, rank);
  const king = pos.board[from];
  if (!king || king.type !== 'k' || king.color !== color || king.moved) return [];
  const enemy = other(color);
  const moves: Move[] = [];
  const clear = (files: number[]) => files.every((f) => !pos.board[sq(f, rank)] && !towerAt(pos, sq(f, rank)));
  const open = (files: number[]) => files.slice(1).every((f, i) => passable(pos, sq(files[i], rank), sq(f, rank)));
  const safe = (files: number[]) => files.every((f) => !isAttacked(pos, sq(f, rank), enemy));
  const sides = [
    { castle: 'k' as const, rook: 7, empty: [5, 6], path: [4, 5, 6, 7], walk: [4, 5, 6], to: 6 },
    { castle: 'q' as const, rook: 0, empty: [1, 2, 3], path: [4, 3, 2, 1, 0], walk: [4, 3, 2], to: 2 },
  ];
  for (const s of sides) {
    const rook = pos.board[sq(s.rook, rank)];
    if (!rook || rook.type !== 'r' || rook.color !== color || rook.moved) continue;
    if (clear(s.empty) && open(s.path) && safe(s.walk)) moves.push({ from, to: sq(s.to, rank), castle: s.castle });
  }
  return moves;
}

/** Returns a new position with the move made. The turn is not changed. */
export function makeMove(pos: Position, move: Move): Position {
  const board = pos.board.slice();
  const piece = board[move.from]!;
  const captured = move.capture !== undefined;
  if (captured) board[move.capture!] = null;
  board[move.from] = null;
  board[move.to] = { ...piece, moved: true, type: move.promotion ?? piece.type };
  if (move.castle) {
    const rank = rankOf(move.from);
    const rookFrom = sq(move.castle === 'k' ? 7 : 0, rank);
    const rookTo = sq(move.castle === 'k' ? 5 : 3, rank);
    board[rookTo] = { ...board[rookFrom]!, moved: true };
    board[rookFrom] = null;
  }
  const forward = piece.color === 'w' ? 8 : -8;
  return {
    ...pos,
    board,
    epSquare: move.doubleStep ? move.from + forward : null,
    halfmove: captured || piece.type === 'p' ? 0 : pos.halfmove + 1,
  };
}

/** Every legal move for one side, optionally from a single square. */
export function legalMoves(pos: Position, color: Color = pos.turn, only?: Square): Move[] {
  const candidates: Move[] = [];
  for (let s = 0; s < 64; s++) {
    if (only !== undefined && s !== only) continue;
    if (pos.board[s]?.color === color) candidates.push(...pseudoMoves(pos, s));
  }
  if (only === undefined || pos.board[only]?.type === 'k') candidates.push(...castlingMoves(pos, color));
  return candidates.filter((m) => {
    if (only !== undefined && m.from !== only) return false;
    // Kings are never captured.
    if (m.capture !== undefined && pos.board[m.capture]?.type === 'k') return false;
    return !inCheck(makeMove(pos, m), color);
  });
}
