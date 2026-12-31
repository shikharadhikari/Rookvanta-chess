/**
 * Board geometry and piece movement. Every variant rule that changes how a piece
 * moves lives here, so that check detection and legal moves can never disagree.
 */
import type { Color, Move, Piece, PieceType, Position, Square } from './gameTypes';

export const fileOf = (s: Square) => s & 7;
export const rankOf = (s: Square) => s >> 3;
export const sq = (file: number, rank: number): Square => rank * 8 + file;
export const onBoard = (f: number, r: number) => f >= 0 && f < 8 && r >= 0 && r < 8;
export const name = (s: Square) => 'abcdefgh'[fileOf(s)] + (rankOf(s) + 1);
export const parseSquare = (n: string): Square => sq('abcdefgh'.indexOf(n[0]), Number(n[1]) - 1);
export const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');
export const colorName = (c: Color) => (c === 'w' ? 'White' : 'Black');
export const PIECE_NAMES: Record<PieceType, string> = {
  p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king',
};

export const edgeKey = (a: Square, b: Square) => (a < b ? `${a}-${b}` : `${b}-${a}`);

const wallBlocks = (pos: Position, a: Square, b: Square) => {
  const key = edgeKey(a, b);
  return pos.structures.walls.includes(key) && !pos.structures.bridges.includes(key);
};

/**
 * Can a piece step between two neighbouring squares? A diagonal step is blocked
 * only when walls close both of the two-step routes around the corner.
 */
export function passable(pos: Position, a: Square, b: Square): boolean {
  if (!pos.structures.walls.length) return true;
  const df = fileOf(b) - fileOf(a);
  const dr = rankOf(b) - rankOf(a);
  if (!df || !dr) return !wallBlocks(pos, a, b);
  const side = sq(fileOf(a) + df, rankOf(a));
  const up = sq(fileOf(a), rankOf(a) + dr);
  return (!wallBlocks(pos, a, side) && !wallBlocks(pos, side, b)) || (!wallBlocks(pos, a, up) && !wallBlocks(pos, up, b));
}

export const towerAt = (pos: Position, s: Square) => pos.structures.towers.find((t) => t.square === s);

export function nearOwnTower(pos: Position, s: Square, color: Color): boolean {
  return pos.structures.towers.some(
    (t) => t.owner === color && Math.max(Math.abs(fileOf(t.square) - fileOf(s)), Math.abs(rankOf(t.square) - rankOf(s))) <= 1,
  );
}

type Dir = readonly [number, number];
const ORTHOGONAL: Dir[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAGONAL: Dir[] = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ALL: Dir[] = [...ORTHOGONAL, ...DIAGONAL];
const KNIGHT: Dir[] = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const SLIDES: Partial<Record<PieceType, Dir[]>> = { b: DIAGONAL, r: ORTHOGONAL, q: ALL };

/**
 * All squares a piece can reach, ignoring king safety and castling.
 * `attacking` asks "which squares does it threaten?" instead of "where can it go?".
 */
export function pseudoMoves(pos: Position, from: Square, attacking = false): Move[] {
  const piece = pos.board[from] as Piece;
  const { color } = piece;
  const moves: Move[] = [];
  const seen = new Set<Square>();
  const boosted = nearOwnTower(pos, from, color);
  const f0 = fileOf(from);
  const r0 = rankOf(from);
  const forward = color === 'w' ? 1 : -1;

  const free = (s: Square) => !pos.board[s] && !towerAt(pos, s);
  const enemy = (s: Square) => !!pos.board[s] && pos.board[s]!.color !== color;
  const add = (to: Square, extra: Partial<Move> = {}) => {
    if (seen.has(to)) return;
    seen.add(to);
    moves.push({ from, to, ...(enemy(to) ? { capture: to } : {}), ...extra });
  };
  /** Destination one step from `s`, if it may be entered by moving or capturing. */
  const step = (s: Square, [df, dr]: Dir): Square | null => {
    const f = fileOf(s) + df;
    const r = rankOf(s) + dr;
    if (!onBoard(f, r)) return null;
    const t = sq(f, r);
    return passable(pos, s, t) ? t : null;
  };

  const patterns: PieceType[] = [piece.type, ...piece.abilities];

  // Directions this piece may slide in, used by tower and ambush "turn" steps.
  const slideDirs: Dir[] = [];
  for (const t of patterns) for (const d of SLIDES[t] ?? []) if (!slideDirs.includes(d)) slideDirs.push(d);

  for (const type of patterns) {
    if (type === 'k') {
      for (const d of ALL) {
        const t = step(from, d);
        if (t === null) continue;
        if (free(t) || enemy(t)) add(t);
        // Tower: a two-square step. It never captures, so kings never attack at range.
        if (boosted && !attacking && free(t)) {
          const u = step(t, d);
          if (u !== null && free(u)) add(u, { boosted: true });
        }
      }
    }
    if (type === 'n') {
      for (const [df, dr] of KNIGHT) {
        if (!onBoard(f0 + df, r0 + dr)) continue;
        const t = sq(f0 + df, r0 + dr);
        if (free(t) || enemy(t)) add(t);
        if (boosted && free(t)) {
          const long: Dir = Math.abs(df) === 2 ? [Math.sign(df), 0] : [0, Math.sign(dr)];
          const u = step(t, long);
          if (u !== null && (free(u) || enemy(u))) add(u, { boosted: true });
        }
      }
    }
    const dirs = SLIDES[type];
    if (dirs) {
      const turning = boosted || (piece.type === 'r' && type === 'r' && pos.rookTurn[color]);
      const turnDirs = boosted ? slideDirs : ORTHOGONAL;
      for (const d of dirs) {
        let cur = from;
        for (;;) {
          const t = step(cur, d);
          if (t === null) break;
          if (enemy(t)) add(t);
          if (!free(t)) break;
          add(t);
          cur = t;
          if (turning) {
            for (const e of turnDirs) {
              if (e[0] === d[0] && e[1] === d[1]) continue;
              if (e[0] === -d[0] && e[1] === -d[1]) continue;
              const u = step(t, e);
              if (u !== null && u !== from && (free(u) || enemy(u))) add(u, { boosted: true });
            }
          }
        }
      }
    }
    if (type === 'p') {
      const own = piece.type === 'p';
      const one = step(from, [0, forward]);
      if (one !== null && free(one) && !attacking) {
        add(one);
        const startRank = color === 'w' ? 1 : 6;
        if (own) {
          const two = step(one, [0, forward]);
          if (two !== null && free(two)) {
            if (r0 === startRank || pos.pawnDouble[color]) add(two, { doubleStep: true });
            else if (boosted) add(two, { boosted: true });
          }
        }
      }
      for (const df of [-1, 1]) {
        const d: Dir = [df, forward];
        const t = step(from, d);
        if (t === null) continue;
        if (attacking || enemy(t)) add(t);
        else if (own && pos.epSquare === t) {
          const victimSquare = sq(fileOf(t), r0);
          const victim = pos.board[victimSquare];
          if (victim && victim.color !== color && victim.type === 'p') add(t, { capture: victimSquare });
        }
        if (boosted && free(t)) {
          const u = step(t, d);
          if (u !== null && (attacking || enemy(u))) add(u, { boosted: true });
        }
      }
    }
  }
  // A pawn that reaches the far rank must promote, however it got there.
  if (piece.type === 'p') {
    const last = color === 'w' ? 7 : 0;
    return moves.flatMap((m) =>
      rankOf(m.to) === last && !attacking
        ? (['q', 'r', 'b', 'n'] as const).map((promotion) => ({ ...m, promotion }))
        : [m],
    );
  }
  return moves;
}

export function isAttacked(pos: Position, target: Square, by: Color): boolean {
  for (let s = 0; s < 64; s++) {
    const p = pos.board[s];
    if (p && p.color === by && pseudoMoves(pos, s, true).some((m) => m.to === target)) return true;
  }
  return false;
}

export const kingSquare = (pos: Position, color: Color): Square =>
  pos.board.findIndex((p) => p?.type === 'k' && p.color === color);

export const inCheck = (pos: Position, color: Color) => isAttacked(pos, kingSquare(pos, color), other(color));
