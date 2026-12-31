/**
 * The Prophecy: score 10 points by making predicted events happen.
 * A round lasts five moves by each player. Each round deals one secret prophecy
 * per player and one public prophecy that either player may claim.
 */
import { colorName, fileOf, inCheck, kingSquare, other, pseudoMoves, rankOf } from '../../engine/chessEngine';
import { legalMoves, makeMove } from '../../engine/moveValidation';
import type {
  Color, GameState, ModeRules, Move, MoveRecord, Position, Prophecy, ProphecyKind,
} from '../../engine/gameTypes';

export const TARGET = 10;
export const ROUND_MOVES = 5;
/** A prophecy is only dealt if it could be fulfilled within this many of your own moves. */
const SEARCH_DEPTH = 3;

const rel = (square: number, color: Color) => (color === 'w' ? rankOf(square) : 7 - rankOf(square));
const takes = (r: MoveRecord, type: string) => r.victim?.type === type;

export const PROPHECIES: Record<ProphecyKind, { text: string; points: number; test: (r: MoveRecord) => boolean }> = {
  takeKnight: { text: 'Capture an enemy knight.', points: 3, test: (r) => takes(r, 'n') },
  takeBishop: { text: 'Capture an enemy bishop.', points: 3, test: (r) => takes(r, 'b') },
  takeQueen: { text: 'Capture the enemy queen.', points: 5, test: (r) => takes(r, 'q') },
  bishopStrikes: { text: 'Capture a piece using a bishop.', points: 3, test: (r) => !!r.victim && r.piece.type === 'b' },
  knightStrikes: { text: 'Capture a piece using a knight.', points: 3, test: (r) => !!r.victim && r.piece.type === 'n' },
  pawnStrikes: { text: 'Capture a piece using a pawn.', points: 2, test: (r) => !!r.victim && r.piece.type === 'p' },
  pawnFourth: {
    text: 'Move a pawn to your fourth rank.', points: 1,
    test: (r) => r.piece.type === 'p' && rel(r.move.to, r.color) === 3,
  },
  pawnFifth: {
    text: 'Move a pawn to your fifth rank.', points: 2,
    test: (r) => r.piece.type === 'p' && rel(r.move.to, r.color) === 4,
  },
  check: { text: 'Deliver check.', points: 3, test: (r) => r.givesCheck },
  castle: { text: 'Bring your king to safety by castling.', points: 3, test: (r) => !!r.move.castle },
  promote: { text: 'Promote a pawn.', points: 5, test: (r) => !!r.move.promotion },
  rookFar: {
    text: "Move a rook into the enemy's two back ranks.", points: 4,
    test: (r) => r.piece.type === 'r' && rel(r.move.to, r.color) >= 6,
  },
  knightCentre: {
    text: 'Move a knight onto d4, e4, d5 or e5.', points: 2,
    test: (r) => r.piece.type === 'n' && [27, 28, 35, 36].includes(r.move.to),
  },
  queenFlank: {
    text: 'Move your queen onto the a-file or h-file.', points: 2,
    test: (r) => r.piece.type === 'q' && (fileOf(r.move.to) === 0 || fileOf(r.move.to) === 7),
  },
  kingWalk: {
    text: 'March your king to your third rank or beyond.', points: 4,
    test: (r) => r.piece.type === 'k' && rel(r.move.to, r.color) >= 2,
  },
};

const KINDS = Object.keys(PROPHECIES) as ProphecyKind[];

/**
 * Looks ahead at the player's own moves (the opponent standing still) and
 * returns every prophecy that can be fulfilled from this position.
 */
export function achievable(start: Position, color: Color, depth = SEARCH_DEPTH): Set<ProphecyKind> {
  const found = new Set<ProphecyKind>();
  const seen = new Set<string>();
  const enemy = other(color);
  let frontier: Position[] = [{ ...start, turn: color }];
  for (let d = 0; d < depth && frontier.length; d++) {
    const next: Position[] = [];
    const last = d + 1 === depth;
    for (const pos of frontier) {
      // At the deepest level, only moves that could prove something new are checked for legality.
      const moves = last ? candidates(pos, color) : legalMoves(pos, color);
      for (const move of moves) {
        const piece = pos.board[move.from]!;
        const victim = move.capture !== undefined ? pos.board[move.capture] : null;
        if (victim?.type === 'k') continue;
        const record: MoveRecord = { color, move, piece, victim, bounced: false, givesCheck: false };
        const wanted = KINDS.filter((k) => !found.has(k) && PROPHECIES[k].test(record));
        const seekCheck = !found.has('check');
        if (last && !wanted.length && !seekCheck) continue;
        const after = makeMove(pos, move);
        const gives = seekCheck && inCheck(after, enemy);
        if (last && !wanted.length && !gives) continue;
        if (last && inCheck(after, color)) continue;
        for (const k of wanted) found.add(k);
        if (gives) found.add('check');
        if (!last && !gives) {
          const key = after.board.map((p) => (p ? p.color + p.type : '.')).join('');
          if (!seen.has(key)) {
            seen.add(key);
            next.push(after);
          }
        }
      }
    }
    frontier = next;
  }
  return found;
}

/** Pseudo-legal moves, with the king's moves (including castling) already validated. */
function candidates(pos: Position, color: Color): Move[] {
  const king = kingSquare(pos, color);
  const moves = legalMoves(pos, color, king);
  for (let s = 0; s < 64; s++) if (s !== king && pos.board[s]?.color === color) moves.push(...pseudoMoves(pos, s));
  return moves;
}

/** Deterministic random numbers kept in the state, so undo cannot re-roll a prophecy. */
function random(state: GameState): number {
  const p = state.prophecy!;
  p.seed = (p.seed * 48271) % 2147483647;
  return p.seed / 2147483647;
}

function pick(state: GameState, options: ProphecyKind[]): Prophecy | null {
  if (!options.length) return null;
  const kind = options[Math.floor(random(state) * options.length)];
  return { kind, points: PROPHECIES[kind].points, done: false };
}

function deal(state: GameState) {
  const p = state.prophecy!;
  const previous = [p.shared?.kind, p.secret.w?.kind, p.secret.b?.kind];
  const possible = { w: achievable(state.pos, 'w'), b: achievable(state.pos, 'b') };
  const fresh = (list: ProphecyKind[]) => {
    const unseen = list.filter((k) => !previous.includes(k));
    return unseen.length ? unseen : list;
  };
  p.round++;
  p.moves = { w: 0, b: 0 };
  p.shared = pick(state, fresh(KINDS.filter((k) => possible.w.has(k) && possible.b.has(k))));
  for (const c of ['w', 'b'] as const) {
    p.secret[c] = pick(state, fresh([...possible[c]].filter((k) => k !== p.shared?.kind)));
  }
}

/** Scores anything the move fulfilled, and ends the game at ten points. */
export function prophecyWinner(state: GameState, record: MoveRecord) {
  const p = state.prophecy!;
  const { color } = record;
  for (const [card, shared] of [[p.secret[color], false], [p.shared, true]] as const) {
    if (!card || card.done || !PROPHECIES[card.kind].test(record)) continue;
    card.done = true;
    p.score[color] += card.points;
    p.completed.push({ color, kind: card.kind, points: card.points, shared, round: p.round });
    state.events.push(
      `Prophecy fulfilled! ${colorName(color)} earns ${card.points}: ${PROPHECIES[card.kind].text}`,
    );
  }
  if (p.score[color] >= TARGET)
    state.result = { winner: color, reason: `${colorName(color)} reached ${p.score[color]} prophecy points.` };
}

export const prophecyRules: ModeRules = {
  id: 'prophecy',
  setup(state, setup) {
    state.prophecy = {
      seed: ((setup.seed ?? Math.floor(Math.random() * 1e9)) % 2147483646) + 1,
      round: 0,
      score: { w: 0, b: 0 },
      secret: { w: null, b: null },
      shared: null,
      moves: { w: 0, b: 0 },
      completed: [],
    };
    deal(state);
  },
  endTurn(state, mover) {
    state.prophecy!.moves[mover]++;
  },
  startTurn(state) {
    const p = state.prophecy!;
    if (p.moves.w >= ROUND_MOVES && p.moves.b >= ROUND_MOVES) {
      deal(state);
      state.events.push(`Round ${p.round} begins. New prophecies have arrived.`);
    }
  },
};
