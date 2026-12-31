/**
 * The shared game core: creating games, applying actions, passing turns and
 * deciding results. Mode-specific behaviour is supplied by ModeRules hooks.
 */
import { colorName, inCheck, name, other, sq } from './chessEngine';
import { legalMoves, makeMove } from './moveValidation';
import type {
  Color, GameAction, GameSetup, GameState, ModeId, Move, MoveRecord, Piece, PieceType, Position,
} from './gameTypes';
import { MODE_RULES } from '../games';
import { canBuild, hasBuildOption, performStructure } from '../games/architect/rules';
import { borrowBlocker } from '../games/timeDebt/rules';
import { prophecyWinner } from '../games/prophecy/rules';

export function initialPosition(): Position {
  const board: (Piece | null)[] = Array(64).fill(null);
  const back: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  const put = (square: number, type: PieceType, color: Color) => {
    board[square] = { id: `${color}${type}${square}`, type, color, moved: false, abilities: [] };
  };
  for (let f = 0; f < 8; f++) {
    put(sq(f, 0), back[f], 'w');
    put(sq(f, 1), 'p', 'w');
    put(sq(f, 6), 'p', 'b');
    put(sq(f, 7), back[f], 'b');
  }
  return {
    board,
    turn: 'w',
    epSquare: null,
    halfmove: 0,
    structures: { walls: [], bridges: [], towers: [] },
    pawnDouble: { w: false, b: false },
    rookTurn: { w: false, b: false },
  };
}

export function newGame(mode: ModeId, setup: GameSetup = {}): GameState {
  const state: GameState = {
    mode,
    pos: initialPosition(),
    turn: { movesMade: 0, extras: [], borrowed: 0 },
    turnNumber: 1,
    history: [],
    captured: { w: [], b: [] },
    lastMove: null,
    events: [],
    repetition: [],
    result: null,
  };
  MODE_RULES[mode].setup(state, setup);
  state.repetition = [positionKey(state)];
  return state;
}

/** Legal moves for the side to move, including restrictions on bonus moves. */
export function movesFor(state: GameState, from?: number): Move[] {
  if (state.result) return [];
  let moves = legalMoves(state.pos, state.pos.turn, from);
  const limit = state.turn.movesMade > 0 ? state.turn.extras[0] : undefined;
  if (limit?.noCapture) moves = moves.filter((m) => m.capture === undefined);
  if (limit?.noCheck) moves = moves.filter((m) => !inCheck(makeMove(state.pos, m), other(state.pos.turn)));
  return moves;
}

/** Returns the new state, or throws if the action is not allowed. */
export function applyAction(prev: GameState, action: GameAction): GameState {
  if (prev.result) throw new Error('The game is over.');
  const state: GameState = structuredClone(prev);
  state.events = [];
  const mover = state.pos.turn;

  if (action.kind === 'resign') {
    state.result = { winner: other(action.color), reason: `${colorName(action.color)} resigned.` };
    return state;
  }

  if (action.kind === 'borrow') {
    const blocker = borrowBlocker(state);
    if (blocker) throw new Error(blocker);
    state.turn.borrowed++;
    state.turn.extras.push({ source: 'loan' });
    state.events.push(`${colorName(mover)} borrows a move from the future.`);
    return state;
  }

  if (action.kind === 'structure') {
    if (!canBuild(state, action.action)) throw new Error('That construction is not allowed.');
    const text = performStructure(state, action.action);
    state.history.push({ color: mover, text, turnNumber: state.turnNumber, notes: [] });
    state.lastMove = null;
    passTurn(state);
    return state;
  }

  const move = movesFor(state).find(
    (m) => m.from === action.from && m.to === action.to && (!m.promotion || m.promotion === (action.promotion ?? 'q')),
  );
  if (!move) throw new Error('Illegal move.');

  const piece = state.pos.board[move.from]!;
  const victim = move.capture !== undefined ? state.pos.board[move.capture] : null;
  const enemy = other(mover);
  // A shield turns the capture away, unless the capture is needed to escape check.
  const bounced = !!victim && !!state.contract?.shield[enemy] && !inCheck(state.pos, mover);
  const text = notation(state, move);

  if (bounced) {
    state.contract!.shield[enemy] = false;
    state.pos = { ...state.pos, epSquare: null, halfmove: state.pos.halfmove + 1 };
    state.events.push(`${colorName(enemy)}'s shield holds! The capture on ${name(move.to)} is turned away.`);
  } else {
    state.pos = makeMove(state.pos, move);
    if (victim) state.captured[mover].push(victim.type);
  }
  state.lastMove = { from: move.from, to: move.to };
  const record: MoveRecord = { color: mover, move, piece, victim: bounced ? null : victim, bounced, givesCheck: false };
  state.history.push({
    color: mover,
    text: bounced ? `${text} (shielded)` : text,
    turnNumber: state.turnNumber,
    notes: [],
  });
  const before = state.events.length;
  MODE_RULES[state.mode].afterMove?.(state, record);
  record.givesCheck = inCheck(state.pos, enemy);

  state.turn.movesMade++;
  if (state.turn.movesMade > 1) state.turn.extras.shift();
  const entry = state.history[state.history.length - 1];
  if (record.givesCheck) entry.text += '+';
  if (state.prophecy) prophecyWinner(state, record);
  entry.notes = state.events.slice(before);

  if (state.result) return state;

  // Does the same side move again?
  if (state.turn.extras.length) {
    if (record.givesCheck) {
      state.events.push('Check ends the turn; unused extra moves are lost.');
    } else if (movesFor(state).length) {
      return state;
    } else {
      state.events.push('No legal extra move is available.');
    }
  }
  passTurn(state);
  return state;
}

function passTurn(state: GameState) {
  const mover = state.pos.turn;
  const rules = MODE_RULES[state.mode];
  rules.endTurn?.(state, mover);
  state.turn = { movesMade: 0, extras: [], borrowed: 0 };
  state.pos = { ...state.pos, turn: other(mover) };
  if (mover === 'b') state.turnNumber++;
  rules.startTurn?.(state);
  decideResult(state);
}

export function positionKey(state: GameState): string {
  const p = state.pos;
  const board = p.board
    .map((x) => (x ? x.color + x.type + x.abilities.join('') + (x.moved && (x.type === 'k' || x.type === 'r') ? 'm' : '') : '.'))
    .join('');
  return JSON.stringify([
    board, p.turn, p.epSquare, p.structures, p.pawnDouble, p.rookTurn,
    state.contract, state.debt?.debt, state.architect?.points, state.prophecy?.score,
  ]);
}

function insufficientMaterial(state: GameState): boolean {
  const pieces = state.pos.board.filter((p): p is Piece => !!p && p.type !== 'k');
  if (pieces.length === 0) return true;
  if (state.mode === 'architect') return false;
  return pieces.length === 1 && !pieces[0].abilities.length && (pieces[0].type === 'n' || pieces[0].type === 'b');
}

function decideResult(state: GameState) {
  if (state.result) return;
  const side = state.pos.turn;
  const stuck = movesFor(state).length === 0 && !(state.mode === 'architect' && hasBuildOption(state));
  if (stuck) {
    state.result = inCheck(state.pos, side)
      ? { winner: other(side), reason: `Checkmate. ${colorName(other(side))} wins.` }
      : { winner: null, reason: `Stalemate. ${colorName(side)} has no legal move.` };
    return;
  }
  const key = positionKey(state);
  state.repetition.push(key);
  if (insufficientMaterial(state)) state.result = { winner: null, reason: 'Draw: insufficient material to give mate.' };
  else if (state.pos.halfmove >= 100) state.result = { winner: null, reason: 'Draw by the fifty-move rule.' };
  else if (state.repetition.filter((k) => k === key).length >= 3)
    state.result = { winner: null, reason: 'Draw by threefold repetition.' };
}

const LETTER = (t: PieceType) => (t === 'p' ? '' : t.toUpperCase());

/** Algebraic notation, computed before the move is made. */
function notation(state: GameState, move: Move): string {
  if (move.castle) return move.castle === 'k' ? 'O-O' : 'O-O-O';
  const piece = state.pos.board[move.from]!;
  const takes = move.capture !== undefined;
  let prefix = LETTER(piece.type);
  if (piece.type === 'p') {
    if (takes || move.from % 8 !== move.to % 8) prefix = name(move.from)[0];
  } else {
    const rivals = legalMoves(state.pos).filter(
      (m) => m.to === move.to && m.from !== move.from && state.pos.board[m.from]?.type === piece.type,
    );
    if (rivals.length) {
      const sameFile = rivals.some((m) => m.from % 8 === move.from % 8);
      prefix += sameFile ? name(move.from) : name(move.from)[0];
    }
  }
  const promo = move.promotion ? '=' + move.promotion.toUpperCase() : '';
  return `${prefix}${takes ? 'x' : ''}${name(move.to)}${promo}`;
}
