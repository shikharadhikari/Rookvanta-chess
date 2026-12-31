import { describe, expect, it } from 'vitest';
import { applyAction, movesFor, newGame } from '../src/engine/gameState';
import { edgeKey, inCheck, name, parseSquare as s } from '../src/engine/chessEngine';
import { legalMoves } from '../src/engine/moveValidation';
import { canBuild } from '../src/games/architect/rules';
import { borrowBlocker } from '../src/games/timeDebt/rules';
import { achievable, PROPHECIES } from '../src/games/prophecy/rules';
import type { GameState, ModeId, ProphecyKind } from '../src/engine/gameTypes';
import { custom, play } from './helpers';

const targets = (st: GameState, from: string) => movesFor(st, s(from)).map((m) => name(m.to)).sort();
const at = (st: GameState, square: string) => st.pos.board[s(square)];
const wall = (a: string, b: string) => edgeKey(s(a), s(b));
const borrow = (st: GameState) => applyAction(st, { kind: 'borrow' });
const MODES: ModeId[] = ['mutation', 'contract', 'architect', 'timeDebt', 'prophecy'];

describe('every mode', () => {
  it.each(MODES)('%s starts, moves, captures and checkmates', (mode) => {
    let st = newGame(mode, { seed: 3, contracts: { w: ['pawn', 'rook'], b: ['pawn', 'rook'] } });
    expect(movesFor(st)).toHaveLength(20);
    // In The Architect, White could wall off the check, so spend the points first.
    if (st.architect) st.architect.points.w = 0;
    st = play(st, 'f2f3', 'e7e5', 'g2g4', 'd8h4');
    expect(st.result?.winner).toBe('b');
    expect(st.result?.reason).toMatch(/Checkmate/);
    expect(movesFor(st)).toHaveLength(0);
    const cap = play(newGame(mode, { seed: 3 }), 'e2e4', 'd7d5', 'e4d5');
    expect(cap.captured.w).toEqual(['p']);
  });
  it.each(MODES)('%s leaves the previous state untouched, so undo is exact', (mode) => {
    const before = play(newGame(mode, { seed: 9 }), 'e2e4', 'd7d5');
    const copy = JSON.stringify(before);
    play(before, 'e4d5');
    expect(JSON.stringify(before)).toBe(copy);
  });
  it('rejects illegal moves, handles resignation, stalemate and repetition', () => {
    expect(() => play(newGame('mutation'), 'e2e5')).toThrow();
    expect(applyAction(newGame('mutation'), { kind: 'resign', color: 'w' }).result?.winner).toBe('b');
    const stale = play(custom('timeDebt', ['wKf7', 'wQg5', 'bKh8']), 'g5g6');
    expect(stale.result?.reason).toMatch(/Stalemate/);
    const shuffle = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
    expect(play(newGame('mutation'), ...shuffle, ...shuffle).result?.reason).toMatch(/repetition/);
  });
});

describe('mutation', () => {
  it('a capture teaches the victim movement, up to two', () => {
    let st = custom('mutation', ['wKa1', 'bKh8', 'wRb1', 'bNb4', 'bBd3', 'bQf8']);
    st = play(st, 'b1b4');
    expect(at(st, 'b4')!.abilities).toEqual(['n']);
    st = play(st, 'h8g8');
    st = play(st, 'b4d3');
    expect(at(st, 'd3')!.abilities).toEqual(['n', 'b']);
    st = play(st, 'g8h8', 'd3d8', 'h8g7', 'd8f8');
    expect(at(st, 'f8')!.abilities).toEqual(['n', 'b']);
  });
  it('kings never inherit, promotion keeps abilities', () => {
    let st = play(custom('mutation', ['wKa1', 'bKh8', 'bNb2', 'bPh4']), 'a1b2');
    expect(at(st, 'b2')!.abilities).toEqual([]);
    st = custom('mutation', ['wKa1', 'bKh5', 'wPb7']);
    st.pos.board[s('b7')]!.abilities = ['n'];
    st = play(st, 'b7b8q');
    expect(at(st, 'b8')).toMatchObject({ type: 'q', abilities: ['n'] });
  });
  it('inherited movement gives check and cannot expose the king', () => {
    const st = custom('mutation', ['wKe1', 'bKh8', 'bRd3']);
    st.pos.board[s('d3')]!.abilities = ['n'];
    expect(inCheck(st.pos, 'w')).toBe(true);
  });
});

describe('contract', () => {
  const game = (w: ['knight' | 'queen' | 'pawn' | 'rook' | 'stand', 'knight' | 'queen' | 'pawn' | 'rook' | 'stand'], b = w, pieces?: string[]) =>
    pieces ? custom('contract', pieces, 'w', { contracts: { w, b } }) : newGame('contract', { contracts: { w, b } });

  it('needs two different cards', () => {
    expect(() => newGame('contract', { contracts: { w: ['pawn', 'pawn'], b: ['pawn', 'rook'] } })).toThrow();
  });
  it("Knight's Sacrifice gives one non-capturing bonus move, once", () => {
    let st = game(['knight', 'stand'], ['knight', 'stand'], ['wKe1', 'bKe8', 'wRb1', 'bNb4', 'bPa5', 'wPh2']);
    st = play(st, 'b1b4');
    expect(st.pos.turn).toBe('b');
    st = play(st, 'a5b4');
    expect(st.pos.turn).toBe('b');
    expect(movesFor(st).every((m) => m.capture === undefined)).toBe(true);
    st = play(st, 'b4b3');
    expect(st.pos.turn).toBe('w');
    expect(st.contract!.hands.b[0].used).toBe(true);
  });
  it('a bonus earned during a two-move turn is not lost', () => {
    let st = game(['stand', 'pawn'], ['knight', 'pawn'], ['wKe1', 'bKe8', 'wRe2', 'bNe5', 'wPh2']);
    st.turn.extras = [{ source: 'loan' }];
    st = play(st, 'e2e5');
    // The capture gives check, which ends White's turn; Black is still owed the bonus.
    expect(st.pos.turn).toBe('b');
    expect(st.turn.extras.map((e) => e.source)).toEqual(['sacrifice']);
  });
  it("Queen's Gambit shield turns one capture away", () => {
    let st = game(['queen', 'stand'], ['pawn', 'rook'], ['wKa1', 'bKh8', 'wQd1', 'bNd5', 'bRd8', 'wPh2']);
    st = play(st, 'd1d5');
    expect(st.contract!.shield.w).toBe(true);
    st = play(st, 'd8d5');
    expect(at(st, 'd5')!.type).toBe('q');
    expect(at(st, 'd8')!.type).toBe('r');
    expect(st.contract!.shield.w).toBe(false);
    expect(st.pos.turn).toBe('w');
  });
  it("Pawn's Revenge allows a late double step", () => {
    let st = game(['pawn', 'stand'], ['rook', 'queen'], ['wKa1', 'bKh8', 'wPb4', 'wPg3', 'bPa5']);
    st.pos.turn = 'b';
    expect(targets({ ...st, pos: { ...st.pos, turn: 'w' } }, 'g3')).toEqual(['g4']);
    st = play(st, 'a5b4');
    expect(targets(st, 'g3')).toEqual(['g4', 'g5']);
    st = play(st, 'g3g5');
    expect(st.pos.pawnDouble.w).toBe(false);
  });
  it("Rook's Ambush turns a corner once", () => {
    let st = game(['rook', 'stand'], ['pawn', 'queen'], ['wKe1', 'bKh8', 'wRa1', 'bNa4', 'bPh7']);
    st = play(st, 'a1a4', 'h7h6');
    expect(targets(st, 'a4')).toContain('b6');
    st = play(st, 'a4b6');
    expect(st.pos.rookTurn.w).toBe(false);
  });
  it('Last Stand: escape, then one quiet move', () => {
    let st = game(['stand', 'pawn'], ['stand', 'pawn'], ['wKa1', 'bKe8', 'wRb1', 'bPh7']);
    st = play(st, 'b1b8');
    expect(st.pos.turn).toBe('b');
    st = play(st, 'e8d7');
    expect(st.pos.turn).toBe('b');
    expect(movesFor(st).every((m) => m.capture === undefined)).toBe(true);
    st = play(st, 'h7h5');
    expect(st.pos.turn).toBe('w');
  });
  it('gives no Last Stand on checkmate', () => {
    const st = play(game(['stand', 'pawn']), 'f2f3', 'e7e5', 'g2g4', 'd8h4');
    expect(st.result?.winner).toBe('b');
    expect(st.contract!.hands.w[0].used).toBe(false);
  });
});

describe('architect', () => {
  const build = (st: GameState, action: Parameters<typeof canBuild>[1]) => applyAction(st, { kind: 'structure', action });
  it('a check that can still be walled off is not mate', () => {
    const st = play(newGame('architect'), 'f2f3', 'e7e5', 'g2g4', 'd8h4');
    expect(st.result).toBeNull();
    expect(movesFor(st)).toHaveLength(0);
    expect(canBuild(st, { kind: 'wall', edge: wall('f2', 'f3') })).toBe(false); // f3 is occupied
    expect(build(st, { kind: 'tower', square: s('f2') }).pos.turn).toBe('b');
  });
  it('walls stop sliders and pawns but not knights, and cost a turn', () => {
    let st = newGame('architect');
    st = build(st, { kind: 'wall', edge: wall('e3', 'e4') });
    expect(st.architect!.points.w).toBe(4);
    expect(st.pos.turn).toBe('b');
    st = build(st, { kind: 'wall', edge: wall('g6', 'f6') });
    expect(targets(st, 'e2')).toEqual(['e3']);
    expect(targets(st, 'g1')).toContain('f3');
  });
  it('a bridge reopens the boundary and demolition removes a wall', () => {
    let st = custom('architect', ['wKa1', 'bKh8', 'wRd1', 'bPh7']);
    st = build(st, { kind: 'wall', edge: wall('d3', 'd4') });
    st = play(st, 'h7h6');
    expect(targets(st, 'd1')).not.toContain('d4');
    st = build(st, { kind: 'bridge', edge: wall('d3', 'd4') });
    st = play(st, 'h6h5');
    expect(targets(st, 'd1')).toContain('d8');
    expect(st.architect!.points.w).toBe(2);
    st = play(st, 'd1d3', 'h5h4');
    st = build(st, { kind: 'demolish', target: 'bridge', edge: wall('d3', 'd4') });
    expect(st.pos.structures.bridges).toHaveLength(0);
    expect(st.architect!.points.w).toBe(1);
  });
  it('towers block their square and lengthen nearby friendly moves', () => {
    let st = custom('architect', ['wKa1', 'bKh8', 'wPd3', 'wBf1', 'bPh7']);
    st = build(st, { kind: 'tower', square: s('e2') });
    st = play(st, 'h7h6');
    expect(targets(st, 'd3')).toEqual(['d4', 'd5']);
    expect(targets(st, 'f1')).not.toContain('d3');
    expect(targets(st, 'f1')).toContain('h1'); // g2, then turn
    expect(st.architect!.points.w).toBe(3);
  });
  it('refuses occupied squares, sealing squares off, and leaving your king in check', () => {
    const st = custom('architect', ['wKa1', 'bKh8', 'bRa8', 'wPh2']);
    expect(canBuild(st, { kind: 'wall', edge: wall('a1', 'a2') })).toBe(false);
    expect(canBuild(st, { kind: 'tower', square: s('h2') })).toBe(false);
    expect(canBuild(st, { kind: 'tower', square: s('c3') })).toBe(false); // still in check
    expect(canBuild(st, { kind: 'wall', edge: wall('a4', 'a5') })).toBe(true); // blocks the rook
    const open = custom('architect', ['wKa1', 'bKh8', 'wPh2']);
    open.pos.structures.walls = [wall('d4', 'd5'), wall('d4', 'c4'), wall('d4', 'e4')];
    expect(canBuild(open, { kind: 'wall', edge: wall('d4', 'd3') })).toBe(false);
  });
});

describe('time debt', () => {
  it('one borrowed move costs one skipped turn', () => {
    let st = borrow(newGame('timeDebt'));
    st = play(st, 'e2e4');
    expect(st.pos.turn).toBe('w');
    st = play(st, 'g1f3');
    expect(st.debt!.debt.w).toBe(1);
    expect(st.pos.turn).toBe('b');
    st = play(st, 'e7e5');
    expect(st.debt!.debt.w).toBe(0);
    expect(st.pos.turn).toBe('b');
  });
  it('two is the limit, two turns are repaid, no borrowing in debt', () => {
    let st = borrow(borrow(newGame('timeDebt')));
    expect(() => borrow(st)).toThrow();
    st = play(st, 'e2e4', 'd2d4', 'g1f3');
    expect(st.debt!.debt.w).toBe(2);
    st = play(st, 'a7a6', 'a6a5', 'a5a4');
    expect(st.pos.turn).toBe('w');
    expect(st.debt!.debt.w).toBe(0);
  });
  it('a check ends the turn without charging unplayed loans', () => {
    let st = borrow(borrow(custom('timeDebt', ['wKa1', 'bKe8', 'wRd1', 'wPh2'])));
    st = play(st, 'd1e1');
    expect(st.pos.turn).toBe('b');
    expect(st.debt!.debt.w).toBe(0);
    expect(borrowBlocker(st)).toMatch(/check/);
  });
  it('a player in check must play, and the debt waits', () => {
    let st = borrow(custom('timeDebt', ['wKa1', 'bKe8', 'wRd1', 'wPh2', 'bRb8', 'bPh7']));
    st = play(st, 'h2h3', 'd1d2');
    expect(st.debt!.debt.w).toBe(1);
    st = play(st, 'b8b1');
    expect(st.pos.turn).toBe('w');
    expect(st.debt!.debt.w).toBe(1);
    expect(inCheck(st.pos, 'w')).toBe(true);
  });
});

describe('prophecy', () => {
  it('deals only achievable prophecies and never re-rolls on replay', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const st = newGame('prophecy', { seed });
      const p = st.prophecy!;
      const possible = { w: achievable(st.pos, 'w'), b: achievable(st.pos, 'b') };
      for (const c of ['w', 'b'] as const) expect(possible[c].has(p.secret[c]!.kind)).toBe(true);
      if (p.shared) expect(possible.w.has(p.shared.kind) && possible.b.has(p.shared.kind)).toBe(true);
      expect(newGame('prophecy', { seed }).prophecy).toEqual(p);
    }
  }, 60000);
  it('scores points, starts a new round after five moves each', () => {
    let st = newGame('prophecy', { seed: 1 });
    st.prophecy!.secret.w = { kind: 'pawnFourth', points: 1, done: false };
    st = play(st, 'e2e4');
    expect(st.prophecy!.score.w).toBeGreaterThanOrEqual(1);
    st = play(st, 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'd2d3', 'd7d6', 'b1c3', 'g8f6');
    expect(st.prophecy!.round).toBe(2);
    expect(st.prophecy!.moves).toEqual({ w: 0, b: 0 });
  });
  it('ten points wins', () => {
    const st = newGame('prophecy', { seed: 2 });
    st.prophecy!.score.w = 9;
    st.prophecy!.secret.w = { kind: 'pawnFourth' as ProphecyKind, points: PROPHECIES.pawnFourth.points, done: false };
    const next = play(st, 'e2e4');
    expect(next.result).toMatchObject({ winner: 'w' });
    expect(next.result!.reason).toMatch(/prophecy/);
  });
});

describe('random play in every mode', () => {
  it.each(MODES)('%s never captures a king or leaves the mover in check', (mode) => {
    let seed = 11;
    const rand = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let g = 0; g < 6; g++) {
      let st = newGame(mode, { seed: g + 1, contracts: { w: ['knight', 'stand'], b: ['queen', 'rook'] } });
      for (let i = 0; i < 90 && !st.result; i++) {
        if (mode === 'timeDebt' && !borrowBlocker(st) && rand(4) === 0) st = borrow(st);
        const mover = st.pos.turn;
        const moves = movesFor(st);
        const captures = moves.filter((m) => m.capture !== undefined);
        const m = captures.length && rand(2) ? captures[rand(captures.length)] : moves[rand(moves.length)];
        if (mode === 'architect' && st.architect!.points[mover] && rand(6) === 0) {
          const edge = wall(name(8 * (2 + rand(4)) + rand(8)), name(8 * (2 + rand(4)) + rand(8)));
          const action = { kind: 'wall' as const, edge };
          if (canBuild(st, action)) { st = applyAction(st, { kind: 'structure', action }); continue; }
        }
        if (!m) break;
        st = applyAction(st, { kind: 'move', from: m.from, to: m.to, promotion: m.promotion });
        expect(st.pos.board.filter((p) => p?.type === 'k')).toHaveLength(2);
        expect(inCheck(st.pos, mover)).toBe(false);
        if (!st.result) expect(legalMoves(st.pos).length + (mode === 'architect' ? 1 : 0)).toBeGreaterThan(0);
      }
    }
  }, 120000);
});
