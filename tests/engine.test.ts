import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { newGame } from '../src/engine/gameState';
import { name } from '../src/engine/chessEngine';
import { legalMoves, makeMove } from '../src/engine/moveValidation';
import type { GameState, Position } from '../src/engine/gameTypes';

const uci = (p: Position) => legalMoves(p).map((m) => name(m.from) + name(m.to) + (m.promotion ?? '')).sort();

describe('standard chess agrees with chess.js', () => {
  it('in random games (same legal moves at every ply)', () => {
    let seed = 7;
    const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    let plies = 0;
    for (let g = 0; g < 60; g++) {
      const ref = new Chess();
      let state: GameState = newGame('mutation');
      let pos = state.pos;
      for (let i = 0; i < 150 && !ref.isGameOver(); i++) {
        const expected = ref.moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? '')).sort();
        expect(uci(pos), ref.fen()).toEqual(expected);
        const moves = legalMoves(pos);
        // favour castling, promotion and en passant so they get exercised
        const special = moves.filter((m) => m.castle || m.promotion || (m.capture !== undefined && m.capture !== m.to));
        const pool = special.length && rand() < 0.7 ? special : moves;
        const m = pool[Math.floor(rand() * pool.length)];
        ref.move({ from: name(m.from), to: name(m.to), promotion: m.promotion });
        pos = { ...makeMove(pos, m), turn: pos.turn === 'w' ? 'b' : 'w' };
        plies++;
      }
    }
    expect(plies).toBeGreaterThan(3000);
  }, 120000);
  it('perft(3) from the start is 8902', () => {
    const perft = (p: Position, d: number): number =>
      d === 0 ? 1 : legalMoves(p).reduce((n, m) => n + perft({ ...makeMove(p, m), turn: p.turn === 'w' ? 'b' : 'w' }, d - 1), 0);
    expect(perft(newGame('mutation').pos, 3)).toBe(8902);
  }, 60000);
});


