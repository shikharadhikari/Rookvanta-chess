/**
 * The referee. Pure logic with no network or storage, so it can be tested
 * directly. It applies the same rules as local play and hides each player's secrets.
 */
import { applyAction, newGame } from '../engine/gameState';
import { colorName, other } from '../engine/chessEngine';
import type { Color, ContractId, GameAction, GameState, ModeId } from '../engine/gameTypes';
import { allStructureActions } from '../games/architect/rules';
import { CONTRACT_IDS } from '../games/contract/rules';
import type { OfferKind, RoomView } from './protocol';

/** How many positions are kept for take-backs. */
export const UNDO_DEPTH = 20;

export interface RoomMeta {
  code: string;
  mode: ModeId;
  /** The colour given to the first player to arrive. */
  hostColor: Color;
  tokens: Record<Color, string | null>;
  picks: Partial<Record<Color, ContractId[]>>;
  offer: { kind: OfferKind; from: Color } | null;
  seq: number;
}

export interface Room extends RoomMeta {
  /** Recent positions, newest last. Empty until the game starts. */
  states: GameState[];
}

export class RuleError extends Error {}
const fail = (message: string): never => {
  throw new RuleError(message);
};

export const createRoom = (code: string, mode: ModeId, hostColor: Color): Room => ({
  code, mode, hostColor, tokens: { w: null, b: null }, picks: {}, offer: null, seq: 0, states: [],
});

const current = (room: Room): GameState | undefined => room.states[room.states.length - 1];

function push(room: Room, state: GameState) {
  room.states.push(state);
  if (room.states.length > UNDO_DEPTH) room.states.shift();
  room.seq++;
}

function startIfReady(room: Room) {
  if (room.states.length || !room.tokens.w || !room.tokens.b) return;
  if (room.mode === 'contract') {
    const { w, b } = room.picks;
    if (w && b) push(room, newGame('contract', { contracts: { w, b } }));
  } else push(room, newGame(room.mode));
}

/**
 * Seats a visitor. `token` is this tab's seat; `spare` is the last seat this
 * browser held, honoured only if nobody is using it.
 */
export function join(
  room: Room, token: string | null, spare: string | null, online: Set<Color>, newToken: () => string,
): { color: Color; token: string } {
  for (const color of ['w', 'b'] as const) {
    if (token && room.tokens[color] === token) return { color, token };
  }
  for (const color of ['w', 'b'] as const) {
    if (spare && room.tokens[color] === spare && !online.has(color)) return { color, token: spare };
  }
  const color = [room.hostColor, other(room.hostColor)].find((c) => !room.tokens[c]) ?? fail('This room already has two players.');
  const issued = newToken();
  room.tokens[color] = issued;
  room.seq++;
  startIfReady(room);
  return { color, token: issued };
}

export function pickContracts(room: Room, color: Color, cards: ContractId[]) {
  if (room.mode !== 'contract' || room.states.length) fail('Contracts cannot be chosen now.');
  if (!Array.isArray(cards) || cards.length !== 2 || cards[0] === cards[1] || !cards.every((c) => CONTRACT_IDS.includes(c)))
    fail('Choose two different contracts.');
  if (room.picks[color]) fail('You have already signed.');
  room.picks[color] = [...cards];
  room.seq++;
  startIfReady(room);
}

/** Order-independent comparison of the few fields a construction can have. */
const buildKey = (a: unknown) => {
  const x = (a ?? {}) as Record<string, unknown>;
  return [x.kind, x.target, x.edge, x.square].join('/');
};

export function act(room: Room, color: Color, action: GameAction) {
  const state = current(room) ?? fail('The game has not started.');
  if (state.result) fail('The game is over.');
  let safe: GameAction;
  // Rebuild the action from known fields; nothing else a browser sends is trusted.
  if (action?.kind === 'resign') safe = { kind: 'resign', color };
  else {
    if (state.pos.turn !== color) fail('It is not your turn.');
    if (action?.kind === 'move') safe = { kind: 'move', from: action.from, to: action.to, promotion: action.promotion };
    else if (action?.kind === 'borrow') safe = { kind: 'borrow' };
    else if (action?.kind === 'structure' && room.mode === 'architect') {
      const wanted = buildKey(action.action);
      const known = allStructureActions(state).find((a) => buildKey(a) === wanted) ?? fail('That construction is not allowed.');
      safe = { kind: 'structure', action: known };
    } else return fail('Unknown action.');
  }
  let next: GameState;
  try {
    next = applyAction(state, safe);
  } catch (e) {
    return fail((e as Error).message);
  }
  room.offer = null;
  push(room, next);
}

/** How many positions a take-back by this player would remove (0 = none possible). */
function undoSteps(room: Room, color: Color): number {
  const state = current(room);
  if (!state || state.result) return 0;
  // Step back to the latest earlier position in which this player actually moved.
  for (let i = room.states.length - 2; i >= 0; i--) {
    if (room.states[i].pos.turn === color) return room.states.length - 1 - i;
  }
  return 0;
}

export function offer(room: Room, color: Color, kind: OfferKind) {
  const state = current(room) ?? fail('The game has not started.');
  if (room.offer) fail('There is already an offer on the table.');
  if (kind === 'rematch') {
    if (!state.result) fail('Finish this game first.');
  } else if (kind === 'draw') {
    if (state.result) fail('The game is over.');
  } else if (kind === 'undo') {
    if (!undoSteps(room, color)) fail('There is nothing to take back.');
  } else fail('Unknown offer.');
  room.offer = { kind, from: color };
  room.seq++;
}

/** The opponent accepts or declines; the player who offered may only withdraw. */
export function answer(room: Room, color: Color, accept: boolean) {
  const pending = room.offer ?? fail('There is no offer to answer.');
  if (accept && pending.from === color) fail('Your opponent has to accept.');
  room.offer = null;
  room.seq++;
  if (!accept) return;
  if (pending.kind === 'undo') {
    room.states.splice(room.states.length - undoSteps(room, pending.from));
  } else if (pending.kind === 'draw') {
    const next = structuredClone(current(room)!);
    next.result = { winner: null, reason: 'Draw agreed.' };
    next.events = [`${colorName(color)} accepts the draw.`];
    push(room, next);
  } else {
    // Rematch: the players change colours and start afresh.
    room.tokens = { w: room.tokens.b, b: room.tokens.w };
    room.hostColor = other(room.hostColor);
    room.picks = {};
    room.states = [];
    startIfReady(room);
  }
}

/** Removes everything this player is not entitled to know. */
export function redact(state: GameState, viewer: Color): GameState {
  const view = structuredClone(state);
  view.repetition = [];
  const enemy = other(viewer);
  if (view.prophecy) {
    view.prophecy.seed = 0;
    if (!view.result) view.prophecy.secret[enemy] = null;
  }
  if (view.contract && !view.result) {
    // A sealed card is shown only as a card; which one it is stays on the server.
    view.contract.hands[enemy] = view.contract.hands[enemy].map((c) => (c.used ? c : { id: 'stand', used: false }));
  }
  return view;
}

export function viewFor(room: Room, color: Color, online: Set<Color>): RoomView {
  const enemy = other(color);
  const state = current(room);
  return {
    code: room.code,
    mode: room.mode,
    you: color,
    seq: room.seq,
    state: state ? redact(state, color) : null,
    opponent: !room.tokens[enemy] ? 'absent' : online.has(enemy) ? 'online' : 'offline',
    picked: { you: !!room.picks[color], them: !!room.picks[enemy] },
    offer: room.offer,
    canUndo: undoSteps(room, color) > 0,
  };
}
